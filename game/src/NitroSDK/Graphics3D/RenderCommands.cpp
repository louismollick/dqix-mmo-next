#include "NitroSDK/Graphics3D/Internal.h"
#include "host.h"

extern "C" void BeginModel(Nitro3DModel*, Nitro3DRenderContext*, int, int, int);
extern "C" void runMatrixCommand(int, const int*);
extern "C" void ApplyJoint(const BoneMatrixRenderData*, unsigned);
extern int data_020ef0e8;

Nitro3DRenderCommandHandler* g_nitro3DActiveRenderCommandHandler;
Nitro3DSkinningEquationBuffer g_nitro3DSkinningEquationBuffer;
static Nitro3DRenderContext* pending;

// The game stores function indices in its own RAM. Keep the fourteen
// retired command slots reserved so subsequent function pointers do not
// change when the browser takes over drawing. None can be called.
template<int N> static void RetiredCommand() { __builtin_trap(); }
__attribute__((used)) static void (*const reservedCommands[])() = {
    RetiredCommand<0>, RetiredCommand<1>, RetiredCommand<2>, RetiredCommand<3>,
    RetiredCommand<4>, RetiredCommand<5>, RetiredCommand<6>, RetiredCommand<7>,
    RetiredCommand<8>, RetiredCommand<9>, RetiredCommand<10>, RetiredCommand<11>,
    RetiredCommand<12>, RetiredCommand<13>
};

// Tracking hooks and attached objects read joint matrices during gameplay.
// Use the game's own scales, bind transforms and animation blending.
static void EvaluateJoint(Nitro3DRenderCommandHandler* handler)
{
    int boneIdx = handler->instructionPointer[1];
    handler->currentBoneMatrix = boneIdx;
    handler->flags |= 1 << RCH_FLAG_4;
    auto* array = handler->context->boneMatrixRenderDataArray;
    auto* targetData = array ? &array[boneIdx] : &handler->scratchBoneMatrixRenderData;
    targetData->flags = 0;
    if (handler->context->jointAnimations == NULL ||
        !handler->context->pfnProcessJointAnimations(targetData, handler->context->jointAnimations, boneIdx))
    {
        Nitro3DBoneMatrix* boneMatrix = handler->boneList->GetEntryFromu32Offset<Nitro3DBoneMatrix>(boneIdx);
        intptr_t boneMatrixExtraPtr = (intptr_t)(boneMatrix + 1);
        if ((boneMatrix->flags & 1)) // has no translation component
            targetData->flags |= 4;
        else
        {
            Nitro3DBoneMatrix::Translation* translation =
                (Nitro3DBoneMatrix::Translation*)boneMatrixExtraPtr;
            targetData->translate.x = translation->x;
            targetData->translate.y = translation->y;
            targetData->translate.z = translation->z;
            boneMatrixExtraPtr += sizeof(*translation);
        }

        if (boneMatrix->flags & 2) // does not have any kind of rotation
            targetData->flags |= 2;
        else if (boneMatrix->flags & 8) // use pivot matrix
        {
            int form = (boneMatrix->flags & 0xf0) >> 4;
            Nitro3DBoneMatrix::PivotMatrixData* pivot =
                (Nitro3DBoneMatrix::PivotMatrixData*)boneMatrixExtraPtr;
            fix32_t entryA = pivot->a;
            fix32_t entryB = pivot->b;
            func_020ca7d0(&targetData->rotationMatrix);

            fix32_t unit;
            if (boneMatrix->flags & 0x100)
                unit = 0xfffff000; // -1.0
            else
                unit = 0x1000; // +1.0

            targetData->rotationMatrix.entries[form] = unit;

            struct { uint8_t a, b, c, d; } static const indexLookup[] =
            {
                { 4, 5, 7, 8 },
                { 3, 5, 6, 8 },
                { 3, 4, 6, 7 },
                { 1, 2, 7, 8 },
                { 0, 2, 6, 8 },
                { 0, 1, 6, 7 },
                { 1, 2, 4, 5 },
                { 0, 2, 3, 5 },
                { 0, 1, 3, 4 }
            };

            uint8_t indexA = indexLookup[form].a;
            uint8_t indexB = indexLookup[form].b;

            targetData->rotationMatrix.entries[indexA] = entryA;
            targetData->rotationMatrix.entries[indexB] = entryB;

            fix32_t entryC = (boneMatrix->flags & 0x200) ? -entryB : entryB;
            uint8_t indexC = indexLookup[form].c;
            targetData->rotationMatrix.entries[indexC] = entryC;

            fix32_t entryD = (boneMatrix->flags & 0x400) ? -entryA : entryA;
            uint8_t indexD = indexLookup[form].d;
            targetData->rotationMatrix.entries[indexD] = entryD;
            boneMatrixExtraPtr += sizeof(*pivot);
        }
        else // use specified matrix
        {
            // casting from fix16_t to fix32_t, this is okay because
            // both have 12 bits after the point
            targetData->rotationMatrix.entries[0] = boneMatrix->m_11;
            Nitro3DBoneMatrix::RotationMatrixData* rotation =
                (Nitro3DBoneMatrix::RotationMatrixData*)boneMatrixExtraPtr;
            targetData->rotationMatrix.entries[1] = rotation->entries[0];
            targetData->rotationMatrix.entries[2] = rotation->entries[1];
            targetData->rotationMatrix.entries[3] = rotation->entries[2];
            targetData->rotationMatrix.entries[4] = rotation->entries[3];
            targetData->rotationMatrix.entries[5] = rotation->entries[4];
            targetData->rotationMatrix.entries[6] = rotation->entries[5];
            targetData->rotationMatrix.entries[7] = rotation->entries[6];
            targetData->rotationMatrix.entries[8] = rotation->entries[7];
            boneMatrixExtraPtr += sizeof(*rotation);
        }

        handler->pfnBoneMatrixRenderDataScalePopulate(targetData,
            (Nitro3DBoneMatrix::Scaling*)boneMatrixExtraPtr,
            handler->instructionPointer, boneMatrix->flags);
    }
    auto* context = handler->context;
    if (!(context->flags & 2)) ApplyJoint(targetData, context->model->boneScalingMode);
    if (context->renderCommandHook && context->renderCommandHookCommandID == 6)
        context->renderCommandHook(handler);
}

static void Stack(int op, int slot)
{
    runMatrixCommand(op, &slot);
}

// Only the most recent model owns the current matrix stack. A bone query
// consumes its hierarchy once. Materials, skinning and meshes have no readers.
void EvaluateBones(Nitro3DRenderContext* context)
{
    if (pending != context) return;
    pending = nullptr;
    auto* model = context->model;
    Nitro3DRenderCommandHandler handler = {};
    handler.context = context;
    handler.boneList = &model->boneList;
    handler.boneMatrixBitfield[0] = 1;
    handler.pfnBoneMatrixRenderDataScalePopulate = g_nitro3DPopulateBoneMatrixScalingProcs[model->boneScalingMode];
    g_nitro3DActiveRenderCommandHandler = &handler;
    const bool matrices = !(context->flags & 2);
    const bool draw = !(context->flags & 4);
    bool visible = true;
    auto* ip = (uint8_t*)model + model->renderCommandsOffset;
    while (true)
    {
        handler.instructionPointer = ip;
        const int op = *ip & 31;
        const bool store = *ip & 32, restore = *ip & 64;
        switch (op)
        {
        case 0: ++ip; break;
        case 1:
            g_nitro3DActiveRenderCommandHandler = nullptr;
            return;
        case 2: {
            int value = ip[2] & 1;
            const unsigned int idx = ip[1];
            if (context->visibilityAnimations && (context->animatedVisibilityConditions[idx >> 5] & (1u << (idx & 31))))
                context->pfnProcessVisibilityAnimations(&value, context->visibilityAnimations, idx);
            visible = value;
            ip += 3;
            break;
        }
        case 3:
            if (visible && matrices && draw) Stack(GXFifoCommand_GetMatrix, ip[1]);
            ip += 2;
            break;
        case 4: case 5: ip += 2; break;
        case 6:
            if (context->flags & 8)
            {
                if (matrices && store) Stack(GXFifoCommand_GetMatrix, ip[4]);
            }
            else
            {
                if (matrices && restore) Stack(GXFifoCommand_GetMatrix, ip[4 + store]);
                EvaluateJoint(&handler);
                if (matrices && store) Stack(GXFifoCommand_StoreMatrix, ip[4]);
            }
            ip += 4 + store + restore;
            break;
        case 7: case 8:
            if (draw && matrices && op == 8 && data_020ef0e8 && context->renderCommandHook &&
                context->renderCommandHookCommandID == 8)
            {
                if (restore) Stack(GXFifoCommand_GetMatrix, ip[2 + store]);
                context->renderCommandHook(&handler);
            }
            ip += 2 + store + restore;
            break;
        case 9: ip += 3 + ip[2] * 3; break;
        case 10: ip += 9; break;
        case 11:
            if (matrices && draw)
            {
                const int scale = *ip == 11 ? model->upScale : model->downScale;
                const int xyz[] = {scale, scale, scale};
                runMatrixCommand(GXFifoCommand_ScaleMatrix, xyz);
            }
            ++ip;
            break;
        case 12: case 13: ip += 3; break;
        default: host_halt(6);
        }
    }
}

static void PopulateBitfieldFromAnimData(unsigned int* bitfield, Nitro3DAnimation* anim)
{
    while (anim != NULL)
    {
        for (int i = 0; i < anim->numEntries; i++)
        {
            if (anim->entries[i] & 0x100)
                bitfield[i >> 5] |= 1 << (i & 0x1f);
        }
        anim = anim->pNext;
    }
}

void Nitro3D_Render(Nitro3DRenderContext* renderData)
{
    if ((renderData->flags & 0x10) == 0x10)
    {
        func_020ca3ec(0, renderData->animatedMaterials, sizeof(renderData->animatedMaterials));
        func_020ca3ec(0, renderData->animatedBoneMatrices, sizeof(renderData->animatedBoneMatrices));
        func_020ca3ec(0, renderData->animatedVisibilityConditions, sizeof(renderData->animatedVisibilityConditions));
        if (renderData->materialAnimations != NULL)
            PopulateBitfieldFromAnimData(renderData->animatedMaterials, renderData->materialAnimations);
        if (renderData->jointAnimations != NULL)
            PopulateBitfieldFromAnimData(renderData->animatedBoneMatrices, renderData->jointAnimations);
        if (renderData->visibilityAnimations != NULL)
            PopulateBitfieldFromAnimData(renderData->animatedVisibilityConditions, renderData->visibilityAnimations);

        renderData->flags &= ~0x10;
    }

    BeginModel(renderData->model, renderData, -1, -1, 0);
    pending = renderData;
    // Tracking hooks read the live pose. The first upright billboard
    // also supplies the axis shared by later models.
    if (renderData->renderCommandHook &&
        (renderData->renderCommandHookCommandID == 6 ||
         (renderData->renderCommandHookCommandID == 8 && data_020ef0e8)))
        EvaluateBones(renderData);
    renderData->flags &= ~1;
}

void Nitro3D_RenderMeshWithMaterial(Nitro3DModel* model, unsigned int materialIdx, unsigned int meshIdx, int bind)
{
    BeginModel(model, nullptr, materialIdx, meshIdx, bind);
}
