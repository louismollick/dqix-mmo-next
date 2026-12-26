#include "NitroSDK/Graphics3D/Internal.h"
#include "host.h"

// The billboard hook installed only by LoadBMDJModel for zone scenery.
extern "C" void func_020e2fc0(Nitro3DRenderCommandHandler*);

static void RenderCommand_0(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_1(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_2(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_3(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_4(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_5(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_6(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_7(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_8(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_9(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_10(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_11(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_12(Nitro3DRenderCommandHandler* handler, int modifier);
static void RenderCommand_13(Nitro3DRenderCommandHandler* handler, int modifier);

static void (*s_renderCommands[32])(Nitro3DRenderCommandHandler*, int) =
{
    &RenderCommand_0, &RenderCommand_1, &RenderCommand_2, 
    &RenderCommand_3, &RenderCommand_4, &RenderCommand_5,
    &RenderCommand_6, &RenderCommand_7, &RenderCommand_8,
    &RenderCommand_9, &RenderCommand_10, &RenderCommand_11,
    &RenderCommand_12, &RenderCommand_13
};

static MaterialRenderData s_boundMaterialStorage[64];

Nitro3DRenderCommandHandler* g_nitro3DActiveRenderCommandHandler;

Nitro3DSkinningEquationBuffer g_nitro3DSkinningEquationBuffer;

static Matrix4x4 s_command13TextureMatrix = 
{
    0, 0, 0, 0,
    0, 0, 0, 0,
    0, 0, 16 << 12, 0,
    0, 0, 0, 16 << 12
};

static inline int TestBitfieldBit(const unsigned int* bitfield, unsigned int idx)
{
    return bitfield[idx >> 5] & (1 << (idx & 31));
}

static inline void SetBitfieldBit(unsigned int* bitfield, unsigned int idx)
{
    bitfield[idx >> 5] |= (1 << (idx & 31));
}

static void ExecuteRenderCommands(Nitro3DRenderCommandHandler* handler)
{
    // The game only installs bone and billboard hooks (6, 7 and 8).
    // Material and mesh commands have no callbacks between them.
    if (handler->hooks[4] || handler->hooks[5]) host_halt(6);
    do
    {
        handler->flags &= ~(1 << RCH_FLAG_6);
        uint8_t opcode = handler->instructionPointer[0];
#ifdef MODEL_ONLY
        // Only the hierarchy and scale can feed a later bone read.
        switch (opcode & 31) {
        case 4: case 5: handler->instructionPointer += 2; continue;
        case 9: handler->instructionPointer += 3 + handler->instructionPointer[2] * 3; continue;
        case 10: handler->instructionPointer += 9; continue;
        case 12: case 13: handler->instructionPointer += 3; continue;
        }
#endif
        if (opcode == 4 && handler->instructionPointer[2] == 5 && handler->hooks[8] == func_020e2fc0)
        {
            // Static map batches repeat material + shape in draw order.
            RenderCommand_4(handler, 0);
            RenderCommand_5(handler, 0);
        }
        else
            s_renderCommands[opcode & 0x1f](handler, opcode & 0xe0);
    } while (!(handler->flags & (1 << RCH_FLAG_5)));
}

static void SetUpRenderCommandHandler(Nitro3DRenderCommandHandler* handler, Nitro3DRenderContext* modelData)
{
    func_020ca458(0, handler, sizeof(Nitro3DRenderCommandHandler));
    handler->boneMatrixBitfield[0] = 1;
    handler->flags = 1;
#ifdef MODEL_ONLY
    handler->flags |= 1 << RCH_FLAG_7;
#endif

    uint8_t* commands = modelData->renderCommandList;
    if (commands == NULL)
        commands = (uint8_t*)modelData->model + modelData->model->renderCommandsOffset;
    *(uint8_t* volatile*)&handler->instructionPointer = commands;
    
    handler->context = modelData;

    if (modelData->model != NULL)
        handler->boneList = &modelData->model->boneList;
    else
        handler->boneList = NULL;

    handler->modelMaterials = modelData->model->GetMaterialData();
    handler->meshList = modelData->model->GetMeshList();
    handler->pfnBoneMatrixRenderDataScalePopulate = g_nitro3DPopulateBoneMatrixScalingProcs[modelData->model->boneScalingMode];
    handler->boneScalingMode = modelData->model->boneScalingMode;
    handler->pfnTextureMatrixCreate = g_nitro3DLoadMaterialTextureMatrixProcs[modelData->model->materialCallbackType];

    handler->upScale = modelData->model->upScale;
    handler->downScale = modelData->model->downScale;

    if (modelData->renderCommandHook != NULL && modelData->renderCommandHookCommandID < 32)
    {
        handler->hooks[modelData->renderCommandHookCommandID] = modelData->renderCommandHook;
        handler->hookStages[modelData->renderCommandHookCommandID] = modelData->renderCommandHookStage;
    }

    if (modelData->flags & 1)
        handler->flags |= (1 << RCH_FLAG_7);
    if (modelData->flags & 2)
        handler->flags |= (1 << RCH_FLAG_8);
    if (modelData->flags & 4)
        handler->flags |= (1 << RCH_FLAG_9);
    if (modelData->flags & 8)
        handler->flags |= (1 << RCH_FLAG_10);

    if (modelData->preRenderCallback != NULL)
    {
        void (*proc)(Nitro3DRenderCommandHandler*) = (void(*)(Nitro3DRenderCommandHandler*))modelData->preRenderCallback;
        proc(handler);
    }

    ExecuteRenderCommands(handler);
    modelData->flags &= ~1;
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

#ifdef MODEL_ONLY
extern "C" unsigned BeginModel(Nitro3DModel*, Nitro3DRenderContext*, int, int, int);
extern int data_020ef0e8;
static Nitro3DRenderContext* pending;
bool evaluatingBones;
void EvaluateBones(Nitro3DRenderContext* context)
{
    if (pending != context) return;
    pending = nullptr;
    Nitro3DRenderCommandHandler handler;
    g_nitro3DActiveRenderCommandHandler = &handler;
    evaluatingBones = true;
    SetUpRenderCommandHandler(&handler, context);
    evaluatingBones = false;
    g_nitro3DActiveRenderCommandHandler = nullptr;
}
#endif

#ifdef DUAL
// Record before the first command. Keep the matching range even on an
// early return (a transparent single-mesh draw can still change scale).
extern "C" unsigned BeginModel(Nitro3DModel*, Nitro3DRenderContext*, int, int, int);
extern "C" void EndModel(unsigned);
struct ModelDraw {
    unsigned start;
    ModelDraw(Nitro3DModel* model, Nitro3DRenderContext* context, int material = -1, int mesh = -1, int bind = 0)
        : start(BeginModel(model, context, material, mesh, bind)) {}
    ~ModelDraw() { EndModel(start); }
};
#endif

void Nitro3D_Render(Nitro3DRenderContext* renderData)
{
    Nitro3DRenderCommandHandler handler;
    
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

#ifdef MODEL_ONLY
    BeginModel(renderData->model, renderData, -1, -1, 0);
    pending = renderData;
    // Tracking hooks read the live pose. The first upright billboard
    // also supplies the axis shared by later models.
    if (renderData->renderCommandHook &&
        (renderData->renderCommandHookCommandID == 6 ||
         (renderData->renderCommandHookCommandID == 8 && data_020ef0e8)))
        EvaluateBones(renderData);
    renderData->flags &= ~1;
    return;
#endif
#ifdef DUAL
    ModelDraw draw(renderData->model, renderData);
#endif
    if (g_nitro3DActiveRenderCommandHandler != NULL)
    {
        SetUpRenderCommandHandler(g_nitro3DActiveRenderCommandHandler, renderData);
    }
    else
    {
        g_nitro3DActiveRenderCommandHandler = &handler;
        SetUpRenderCommandHandler(&handler, renderData);
        g_nitro3DActiveRenderCommandHandler = NULL;
    }
}

// nsbmd docs call this 'nop' though the callback still occurs
static void RenderCommand_0(Nitro3DRenderCommandHandler* handler, int modifier)
{
    if (handler->hooks[0] != NULL)
        handler->hooks[0](handler);
    handler->instructionPointer++;
}

// signal end of render commands
static void RenderCommand_1(Nitro3DRenderCommandHandler* handler, int modifier)
{
    if (handler->hooks[1] != NULL)
        handler->hooks[1](handler);
    handler->flags |= (1 << RCH_FLAG_5);
}

// apply visibility condition to be used by animation
// params: condition index, default value (lowest bit used)
static void RenderCommand_2(Nitro3DRenderCommandHandler* handler, int modifier)
{
    if (!(handler->flags & (1 << RCH_FLAG_9)))
    {
        unsigned int conditionIdx = handler->instructionPointer[1];
        handler->command2Arg1 = conditionIdx;
        handler->flags |= (1 << RCH_FLAG_2);
        handler->pCommand2Word = &handler->scratchCommand2Word;

        int callbackStage = (handler->hooks[2] != NULL) ? handler->hookStages[2] : 0;

        unsigned int flagbit6;
        if (callbackStage == 1)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[2](handler);
            callbackStage = (handler->hooks[2] != NULL) ? handler->hookStages[2] : 0;
            flagbit6 = handler->flags & (1 << RCH_FLAG_6);   
        }
        else
            flagbit6 = 0;

        if (flagbit6 == 0)
        {
            Nitro3DRenderContext* modelData = handler->context;
            if (modelData->visibilityAnimations == NULL ||
                !TestBitfieldBit(modelData->animatedVisibilityConditions, conditionIdx) ||
                !modelData->pfnProcessVisibilityAnimations(handler->pCommand2Word, modelData->visibilityAnimations, conditionIdx))
            {
                *handler->pCommand2Word = handler->instructionPointer[2] & 1;
            }
        }

        if (callbackStage == 2)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[2](handler);
            callbackStage = (handler->hooks[2] != NULL) ? handler->hookStages[2] : 0;
            flagbit6 = handler->flags & (1 << RCH_FLAG_6);
        }
        else
            flagbit6 = 0;

        if (flagbit6 == 0)
        {
            if (*handler->pCommand2Word != 0)
                handler->flags |= (1 << RCH_FLAG_0);
            else
                handler->flags &= ~(1 << RCH_FLAG_0);
        }

        if (callbackStage == 3)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[2](handler);
        }
    }
    handler->instructionPointer += 3;
}

// load matrix from stack
// parameters: index to load from
static void RenderCommand_3(Nitro3DRenderCommandHandler* handler, int modifier)
{
    if (!(handler->flags & (1 << RCH_FLAG_9)) && (handler->flags & (1 << RCH_FLAG_0)))
    {
        int callbackStage = (handler->hooks[3] != NULL) ? handler->hookStages[3] : 0;

        unsigned int flagbit6;
        if (callbackStage == 1)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[3](handler);
            callbackStage = (handler->hooks[3] != NULL) ? handler->hookStages[3] : 0;
            flagbit6 = handler->flags & (1 << RCH_FLAG_6);
        }
        else
            flagbit6 = 0;

        if (flagbit6 == 0)
        {
            uint32_t stackPos = handler->instructionPointer[1];
            if (!(handler->flags & (1 << RCH_FLAG_8)))
                SubmitModelCommand(GXFifoCommand_GetMatrix, &stackPos);
        }

        if (callbackStage == 3)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[3](handler);
        }
    }
    handler->instructionPointer += 2;
}

// Optional scale, rotation and translation follow the material in that order.
// A set bit omits the corresponding fields and selects the identity component.
static void ReadTextureTransform(MaterialRenderData* out, const Nitro3DMaterial* material)
{
    out->flags |= 8 | ((material->flags >> 1) & 7);
    const char* next = (const char*)(material + 1);
    if (!(material->flags & 2))
    {
        const auto* scale = (const Nitro3DMaterial::ExtensionData_Bit1*)next;
        out->extensionScaleX = scale->scaleX;
        out->extensionScaleY = scale->scaleY;
        next += sizeof(*scale);
    }
    if (!(material->flags & 4))
    {
        const auto* rotation = (const Nitro3DMaterial::ExtensionData_Bit2*)next;
        out->rotationSine = rotation->sine;
        out->rotationCosine = rotation->cosine;
        next += sizeof(*rotation);
    }
    if (!(material->flags & 8))
    {
        const auto* offset = (const Nitro3DMaterial::ExtensionData_Bit3*)next;
        out->translateX = offset->translateX;
        out->translateY = offset->translateY;
    }
}

static void MaterialBindProc(Nitro3DRenderCommandHandler* handler, int modifier, Nitro3DMaterial* material, unsigned int idx)
{
    handler->boundMaterial = idx;
    handler->flags |= (1 << RCH_FLAG_3);
    MaterialRenderData* targetData;
    MaterialRenderData* modelMaterialArray = handler->context->materialRenderDataArray;
    if (modelMaterialArray != NULL && !(handler->flags & (1 << RCH_FLAG_7)))
        targetData = &modelMaterialArray[idx];
    else if ((modifier == 0x20 || modifier == 0x40) && TestBitfieldBit(handler->materialBitfield, idx))
    {
        if (modelMaterialArray != NULL)
            targetData = &modelMaterialArray[idx];
        else
            targetData = &s_boundMaterialStorage[idx];
    }
    else
    {
        if (modelMaterialArray != NULL)
        {
            SetBitfieldBit(handler->materialBitfield, idx);
            targetData = &handler->context->materialRenderDataArray[idx];
        }
        else
        {
            if (modifier == 0x40)
            {
                SetBitfieldBit(handler->materialBitfield, idx);
                targetData = &s_boundMaterialStorage[idx];
            }
            else
                targetData = &handler->scratchMaterialRenderData;
        }

        targetData->flags = material->flags & 0x20;

        static const unsigned int maskLookup[] =
        {
            0, 0x7fff, 0x7fff0000, 0x7fff7fff,
            0x8000, 0xffff, 0x7fff8000, 0x7fffffff
        };

        int difambMask = maskLookup[(material->flags >> 6) & 7];
        targetData->paramDIF_AMB = (g_nitro3DRenderConfig.diffuseAmbientArg & ~difambMask) |
            (material->paramDIF_AMB & difambMask);

        int speemiMask = maskLookup[(material->flags >> 9) & 7];
        targetData->paramSPE_EMI = (g_nitro3DRenderConfig.specularArg & ~speemiMask) |
            (material->paramSPE_EMI & speemiMask);

        targetData->paramPOLYGON_ATTR = (g_nitro3DRenderConfig.polygonAttrArg & ~material->maskPOLYGON_ATTR) |
            (material->paramPOLYGON_ATTR & material->maskPOLYGON_ATTR);
        targetData->paramTEXIMAGE_PARAMS = material->paramTEXIMAGE_PARAMS;
        targetData->texturePaletteBase = material->texturePaletteVRAMOffset;

        if (material->flags & 1) ReadTextureTransform(targetData, material);

        Nitro3DRenderContext* modelData = handler->context;
        if (modelData->materialAnimations != NULL && TestBitfieldBit(modelData->animatedMaterials, idx))
            modelData->pfnProcessMaterialAnimations(targetData, modelData->materialAnimations, idx);

        if (targetData->flags & (0x10 | 0x08))
        {
            targetData->materialWidth = material->width;
            targetData->materialHeight = material->height;
            targetData->materialScaleX = material->xScale;
            targetData->materialScaleY = material->yScale;
        }
    }
    handler->pMaterialRenderData = targetData;

    if ((targetData->paramPOLYGON_ATTR & 0x1f0000) != 0) // alpha != 0
    {
        if (targetData->flags & 0x20)
            targetData->paramPOLYGON_ATTR &= ~0x1f0000;
        handler->flags &= ~(1 << RCH_FLAG_1);
        if (!(handler->flags & (1 << RCH_FLAG_8)))
        {
            DrawMaterial(targetData->paramDIF_AMB, targetData->paramSPE_EMI, targetData->paramPOLYGON_ATTR,
                targetData->paramTEXIMAGE_PARAMS, targetData->texturePaletteBase);

            if (targetData->flags & (0x10 | 0x08))
                handler->pfnTextureMatrixCreate(targetData);
        }
    }
    else
        handler->flags |= (1 << RCH_FLAG_1);
}

// bind material
// parameters: index of material within the model's MaterialList
static void RenderCommand_4(Nitro3DRenderCommandHandler* handler, int modifier)
{
    if (!(handler->flags & (1 << RCH_FLAG_9)))
    {
        int materialIdx = handler->instructionPointer[1];
        if ((handler->flags & (1 << RCH_FLAG_0)) || !(handler->flags & (1 << RCH_FLAG_3)) || materialIdx != handler->boundMaterial)
        {
            Nitro3DMaterial* material = handler->modelMaterials->GetMaterialByIndex(materialIdx);
            if (material->bindMethod != 0) host_halt(6);
            MaterialBindProc(handler, modifier, material, materialIdx);
        }
    }
    handler->instructionPointer += 2;
}

// Bit 3 marks meshes that restore or scale matrices. Keep their original
// FIFO path for game-visible effects. All other meshes, including short
// equipment and shadow lists, can be drawn directly from the viewer's ROM.
static void DrawMesh(const Nitro3DMesh* mesh)
{
    if (mesh->flags & 8)
        Nitro3Di_SendRawDataToFifo(mesh->GetGPUCommands(), mesh->gpuCommandsLength);
    else
        DrawFromMemory(mesh->GetGPUCommands(), mesh->gpuCommandsLength);
}

static void RenderCommand_5(Nitro3DRenderCommandHandler* handler, int)
{
    int meshIdx = handler->instructionPointer[1];
    handler->instructionPointer += 2;
    const unsigned int skip = (1 << RCH_FLAG_9) | (1 << RCH_FLAG_8) | (1 << RCH_FLAG_1);
    if ((handler->flags & skip) || !(handler->flags & (1 << RCH_FLAG_0))) return;

    Nitro3DMesh* mesh = handler->meshList->GetEntryFromu32Offset<Nitro3DMesh>(meshIdx);
    if (mesh->drawMethod != 0) host_halt(6);
    DrawMesh(mesh);
}

extern "C" void SubmitJoint(const Nitro3DModel* model, const BoneMatrixRenderData* joint, unsigned mode);

// multiply current matrix by bone matrix (on the left)
// parameters: 
// 1) index of bone matrix
// 2) index of parent bone's bone matrix (needed for certain scaling operations)
// 3) unknown, seemingly unused
// if modifier & 0x20: stack position to store result at the end
// if modifier & 0x40: stack position of matrix to retrieve at the start, i.e. 
// you'll retrieve a matrix off the stack and pre-multiply that by the bone matrix
static void RenderCommand_6(Nitro3DRenderCommandHandler* handler, int modifier)
{
    int boneIdx = handler->instructionPointer[1];
    int numBytesConsumed = 4; // by default it's opcode + 3 args
    handler->currentBoneMatrix = boneIdx;
    handler->flags |= (1 << RCH_FLAG_4);
    if (handler->flags & (1 << RCH_FLAG_10))
    {
        if (modifier == 0x40 || modifier == 0x60)
            numBytesConsumed++;
        if (modifier == 0x20 || modifier == 0x60)
        {
            numBytesConsumed++;
            if (!(handler->flags & (1 << RCH_FLAG_8)))
            {
                uint32_t retrievalPosition = handler->instructionPointer[4];
                SubmitModelCommand(GXFifoCommand_GetMatrix, &retrievalPosition);
            }
        }
        handler->instructionPointer += numBytesConsumed;
        return;
    }

    // if the 0x40 bit is set...
    if (modifier == 0x40 || modifier == 0x60)
    {
        // the presence of the 0x20 bit means we have to look one further
        uint8_t* instructionPtr = handler->instructionPointer;
        uint32_t retrievalPosition;
        if (modifier == 0x40) 
            retrievalPosition = instructionPtr[4];
        else 
            retrievalPosition = instructionPtr[5];
        numBytesConsumed++;
        if (!(handler->flags & (1 << RCH_FLAG_8)))
            SubmitModelCommand(GXFifoCommand_GetMatrix, &retrievalPosition);
    }

    handler->pBoneMatrixRenderData = &handler->scratchBoneMatrixRenderData;
    int callbackStage = (handler->hooks[6] != NULL) ? handler->hookStages[6] : 0;

    unsigned int flagbit6;
    if (callbackStage == 1)
    {
        handler->flags &= ~(1 << RCH_FLAG_6);
        handler->hooks[6](handler);
        callbackStage = (handler->hooks[6] != NULL) ? handler->hookStages[6] : 0;
        flagbit6 = handler->flags & (1 << RCH_FLAG_6);
    }
    else
        flagbit6 = 0;

    if (flagbit6 == 0)
    {
        BoneMatrixRenderData* targetData;
        BoneMatrixRenderData* modelBoneArray = handler->context->boneMatrixRenderDataArray;

        bool bit7clear;
        if (modelBoneArray != NULL)
        {
            targetData = &modelBoneArray[boneIdx];
            bit7clear = !(handler->flags & (1 << RCH_FLAG_7));
        }
        else
        {
            targetData = &handler->scratchBoneMatrixRenderData;
            bit7clear = false;
        }

        if (!bit7clear)
        {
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
        }
        handler->pBoneMatrixRenderData = targetData;
    }

    if (callbackStage == 2)
    {
        handler->flags &= ~(1 << RCH_FLAG_6);
        handler->hooks[6](handler);
        callbackStage = (handler->hooks[6] != NULL) ? handler->hookStages[6] : 0;
        flagbit6 = handler->flags & (1 << RCH_FLAG_6);
    }
    else
        flagbit6 = 0;
    
    if (flagbit6 == 0 && !(handler->flags & (1 << RCH_FLAG_8)))
        SubmitJoint(handler->context->model, handler->pBoneMatrixRenderData, handler->boneScalingMode);

    handler->pBoneMatrixRenderData = NULL;
    if (callbackStage == 3)
    {
        handler->flags &= ~(1 << RCH_FLAG_6);
#ifdef DUAL
        extern unsigned DrawingLength();
        const unsigned before = DrawingLength();
#endif
        handler->hooks[6](handler);
#ifdef DUAL
        extern void TrackReads(unsigned, unsigned);
        TrackReads(boneIdx, (DrawingLength() - before) / 8);
#endif
        callbackStage = (handler->hooks[6] != NULL) ? handler->hookStages[6] : 0;
        flagbit6 = handler->flags & (1 << RCH_FLAG_6);
    }
    else
        flagbit6 = 0;

    if (modifier == 0x20 || modifier == 0x60)
    {
        numBytesConsumed++;
        if (flagbit6 == 0 && !(handler->flags & (1 << RCH_FLAG_8)))
        {
            uint32_t storagePosition = handler->instructionPointer[4];
            SubmitModelCommand(GXFifoCommand_StoreMatrix, &storagePosition);
        }
    }

    handler->instructionPointer += numBytesConsumed;
}

// Effects use a free-facing quad. Upright scenery keeps one axis. Hooks
// can take over either the draw or the final bone store independently.
extern "C" void ReadModelView(Matrix4x4* view, unsigned nextMode);

static void DrawBillboard(bool upright)
{
    Matrix4x4 view;
    ReadModelView(&view, 2);
    const bool combined = g_nitro3DRenderConfig.flags & (1 << RENDER_CONFIG_FLAG_0);
    const bool camera = g_nitro3DRenderConfig.flags & (1 << RENDER_CONFIG_FLAG_1);
    if (combined || camera)
    {
        Matrix4x4 extra;
        Mat4x3_ConvertTo4x4(combined ? Nitro3DRenderConfig::GetCombinedWorldViewMatrix() :
            &g_nitro3DRenderConfig.viewMatrix, &extra);
        Mat4x4_Multiply(&view, &extra, &view);
    }

    Matrix4x3 face = {4096, 0, 0, 0, 4096, 0, 0, 0, 4096, 0, 0, 0};
    face.translation = view.rows[3].xyz;
    Vector3fix scale = {Vector3fix_Length(&view.rows[0].xyz), Vector3fix_Length(&view.rows[1].xyz),
                        Vector3fix_Length(&view.rows[2].xyz)};
    if (upright)
    {
        // The game updates only one complete row at a time. The other
        // row keeps its previous x component across consecutive sprites.
        static Matrix3x3 rotation = {4096, 0, 0, 0, 4096, 0, 0, 0, 4096};
        auto& y = rotation.rows[1];
        auto& z = rotation.rows[2];
        if (view.rows[1].y || view.rows[1].z)
        {
            Vector3fix_Normalize(&view.rows[1].xyz, &y);
            z.y = -y.z;
            z.z = y.y;
        }
        else
        {
            Vector3fix_Normalize(&view.rows[2].xyz, &z);
            y.z = -z.y;
            y.y = z.z;
        }
        face.rotation = rotation;
    }
    if (combined || camera)
    {
        const auto* inverse = combined ? Nitro3DRenderConfig::GetInverseCombinedWorldViewMatrix() :
            Nitro3DRenderConfig::GetInverseViewMatrix();
        SubmitModelCommand(GXFifoCommand_LoadMat4x3, inverse);
        SubmitModelCommand(GXFifoCommand_MultiplyMat4x3, &face);
    }
    else SubmitModelCommand(GXFifoCommand_LoadMat4x3, &face);
    SubmitModelCommand(GXFifoCommand_ScaleMatrix, &scale);
}

static void BillboardCommand(Nitro3DRenderCommandHandler* handler, int modifier, int op)
{
    const bool restore = modifier == 0x40 || modifier == 0x60;
    const bool store = modifier == 0x20 || modifier == 0x60;
    if (!(handler->flags & (1 << RCH_FLAG_9)))
    {
        auto hook = [&](int stage) {
            if (!handler->hooks[op] || handler->hookStages[op] != stage) return false;
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[op](handler);
            return (handler->flags & (1 << RCH_FLAG_6)) != 0;
        };
        if (restore && !(handler->flags & (1 << RCH_FLAG_8)))
        {
            unsigned slot = handler->instructionPointer[2 + store];
            SubmitModelCommand(GXFifoCommand_GetMatrix, &slot);
        }
        if (!hook(1) && !(handler->flags & (1 << RCH_FLAG_8))) DrawBillboard(op == 8);
        if (!hook(3) && store && !(handler->flags & (1 << RCH_FLAG_8)))
        {
            unsigned slot = handler->instructionPointer[2];
            SubmitModelCommand(GXFifoCommand_StoreMatrix, &slot);
        }
    }
    handler->instructionPointer += 2 + restore + store;
}

static void RenderCommand_7(Nitro3DRenderCommandHandler* handler, int modifier) { BillboardCommand(handler, modifier, 7); }
static void RenderCommand_8(Nitro3DRenderCommandHandler* handler, int modifier) { BillboardCommand(handler, modifier, 8); }

extern "C" void SubmitSkin(const Nitro3DModel* model, const int* normal, const int* position, unsigned slot);

extern "C" void ResolveBone(unsigned slot, const Nitro3DInvBindMatrix* bind, Nitro3DSSkinningInvBindMatrix* result);

static void RenderCommand_9(Nitro3DRenderCommandHandler* handler, int)
{
    const auto* model = handler->context->model;
    const auto* binds = (const Nitro3DInvBindMatrix*)((const char*)model + model->inverseBindsOffset);
    const auto* command = handler->instructionPointer;
    Matrix4x3 position = {}, direction = {};
    for (unsigned i = 0; i < command[2]; ++i)
    {
        const auto* term = command + 3 + i * 3;
        const unsigned bone = term[1];
        auto& transform = g_nitro3DSkinningEquationBuffer.matrices[bone];
        if (!TestBitfieldBit(handler->invBindBitfield, bone))
        {
            SetBitfieldBit(handler->invBindBitfield, bone);
            ResolveBone(term[0], &binds[bone], &transform);
        }
        // Round each weighted term before summing. Normals have no translation.
        const long long weight = term[2];
        for (int j = 0; j < 12; ++j)
            position.entries[j] += (weight * transform.mat4x4.entries[j + j / 3]) >> 8;
        for (int j = 0; j < 9; ++j)
            direction.entries[j] += (weight * transform.mat3x3.entries[j]) >> 8;
    }

    SubmitSkin(model, direction.entries, position.entries, command[1]);
    handler->instructionPointer += 3 + handler->instructionPointer[2] * 3;
}

// run raw gxfifo commands at the given offset and length.
// notably, the instruction pointer only advances past the offset and
// length data, so presumably this is stored past the end, like constants
// in assembly coming after the return statement
static void RenderCommand_10(Nitro3DRenderCommandHandler* handler, int modifier)
{
    int callbackStage = (handler->hooks[10] != NULL) ? handler->hookStages[10] : 0;
    unsigned int flagbit6;
    if (callbackStage == 1)
    {
        handler->flags &= ~(1 << RCH_FLAG_6);
        handler->hooks[10](handler);
        callbackStage = (handler->hooks[10] != NULL) ? handler->hookStages[10] : 0;
        flagbit6 = handler->flags & (1 << RCH_FLAG_6);
    }
    else
        flagbit6 = 0;

    if (!(handler->flags & (1 << RCH_FLAG_8)) && flagbit6 == 0)
    {
        uint8_t* instructionPtr = handler->instructionPointer;
        uint32_t startOffset = (instructionPtr[1] | (instructionPtr[2] << 8) | (instructionPtr[3] << 16) | (instructionPtr[4] << 24));
        uint32_t length = (instructionPtr[5] | (instructionPtr[6] << 8) | (instructionPtr[7] << 16) | (instructionPtr[8] << 24));
        Nitro3Di_SendRawDataToFifo((uint32_t*)(instructionPtr + startOffset), length); 
    }

    if (callbackStage == 3)
    {
        handler->flags &= ~(1 << RCH_FLAG_6);
        handler->hooks[10](handler);
    }

    handler->instructionPointer += 9;
}

static void ScaleModel(int scale)
{
    const int xyz[] = {scale, scale, scale};
    SubmitModelCommand(GXFifoCommand_ScaleMatrix, xyz);
}

static void RenderCommand_11(Nitro3DRenderCommandHandler* handler, int modifier)
{
    if (!(handler->flags & (1 << RCH_FLAG_8)) && !(handler->flags & (1 << RCH_FLAG_9)))
        ScaleModel(modifier == 0 ? handler->upScale : handler->downScale);
    handler->instructionPointer++;
}

// This instruction isn't explained in the nsbmd docs. Given the use of normals
// as inputs for texture coordinates and the same camera matrices showing up
// as in commands 7 and 8, this might be something like matcap lighting
// 2 parameters: 1) index of material in model's material list to use
// second parameter is unknown / seems to be unused
static void RenderCommand_12(Nitro3DRenderCommandHandler* handler, int modifier)
{
    Matrix3x3 directionMat3x3;
    if (!(handler->flags & (1 << RCH_FLAG_9)) && (handler->flags & (1 << RCH_FLAG_0)))
    {
        // if texcoord transformation mode != 2 (normal), set it to 2 and submit
        // the new params. In this mode, final texture coords to be used
        // are given by (normal) * TextureMatrix + (raw coords)
        // with raw coords being the argument to GXFifoCommand_SetTextureCoords
        if ((handler->pMaterialRenderData->paramTEXIMAGE_PARAMS & 0xc0000000) != 0x80000000)
        {
            handler->pMaterialRenderData->paramTEXIMAGE_PARAMS &= ~0xc0000000;
            handler->pMaterialRenderData->paramTEXIMAGE_PARAMS |= 0x80000000;
            SubmitModelCommand(GXFifoCommand_SetTexImageParams, &handler->pMaterialRenderData->paramTEXIMAGE_PARAMS);
        }
        // switch the matrix mode to texture
        uint32_t textureMatrixMode = 3;
        SubmitModelCommand(GXFifoCommand_SetMatrixMode, &textureMatrixMode);

        int callbackStage = (handler->hooks[12] != NULL) ? handler->hookStages[12] : 0;
        unsigned int flagbit6;
        if (callbackStage == 1)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[12](handler);
            callbackStage = (handler->hooks[12] != NULL) ? handler->hookStages[12] : 0;
            flagbit6 = handler->flags & (1 << RCH_FLAG_6);
        }
        else
            flagbit6 = 0;
            
        if (flagbit6 == 0)
        {
            unsigned int materialWidth = handler->pMaterialRenderData->materialWidth;
            unsigned int materialHeight = handler->pMaterialRenderData->materialHeight;

            uint32_t scaleParams[3];
            scaleParams[0] = materialWidth * 0x8000;
            scaleParams[1] = -materialHeight * 0x8000;
            scaleParams[2] = 0x10000;
            SubmitModelCommand(GXFifoCommand_ScaleMatrix, scaleParams);
            // Due to 4 bits after the fixed point, this * 8 is really a division by 2
            short xcoord = materialWidth * 8;
            short ycoord = materialHeight * 8;
            uint32_t texCoordPack = (unsigned short)xcoord | ((unsigned short)ycoord << 16);
            SubmitModelCommand(GXFifoCommand_SetTextureCoords, &texCoordPack);
        }

        if (callbackStage == 2)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[12](handler);
            callbackStage = (handler->hooks[12] != NULL) ? handler->hookStages[12] : 0;
            flagbit6 = handler->flags & (1 << RCH_FLAG_6);
        }
        else
            flagbit6 = 0;

        if (flagbit6 == 0)
        {
            unsigned int materialIdx = handler->instructionPointer[1];
            Nitro3DMaterial* material = handler->modelMaterials->GetMaterialByIndex(materialIdx);
            if (material->flags & 0x2000)
            {
                intptr_t bit13data = (intptr_t)(material + 1);
                if (!(material->flags & 2))
                    bit13data += sizeof(Nitro3DMaterial::ExtensionData_Bit1);
                if (!(material->flags & 4))
                    bit13data += sizeof(Nitro3DMaterial::ExtensionData_Bit2);
                if (!(material->flags & 8))
                    bit13data += sizeof(Nitro3DMaterial::ExtensionData_Bit3);
                
                Nitro3DMaterial::ExtensionData_Bit13* ptr = (Nitro3DMaterial::ExtensionData_Bit13*)bit13data;
                SubmitModelCommand(GXFifoCommand_MultiplyMat4x4, ptr->matrix.entries);
            }
        }

        if (callbackStage == 3)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[12](handler);
            flagbit6 = handler->flags & (1 << RCH_FLAG_6);
        }
        else
            flagbit6 = 0;

        if (flagbit6 == 0)
        {
            uint32_t posVectorMode = 2;
            SubmitModelCommand(GXFifoCommand_SetMatrixMode, &posVectorMode);
            
            Nitro3D_GetCurrentPosDirMatrices(NULL, &directionMat3x3);
            uint32_t textureMode = 3;
            SubmitModelCommand(GXFifoCommand_SetMatrixMode, &textureMode);
            if (g_nitro3DRenderConfig.flags & (1 << RENDER_CONFIG_FLAG_0))
            {
                SubmitModelCommand(GXFifoCommand_MultiplyMat3x3, &g_nitro3DRenderConfig.viewMatrix.entries);
                SubmitModelCommand(GXFifoCommand_MultiplyMat3x3, &g_nitro3DRenderConfig.objectRotationPosition.rotation.entries);
                SubmitModelCommand(GXFifoCommand_MultiplyMat3x3, &directionMat3x3.entries);
            }
            else if (g_nitro3DRenderConfig.flags & (1 << RENDER_CONFIG_FLAG_1))
            {
                SubmitModelCommand(GXFifoCommand_MultiplyMat3x3, &g_nitro3DRenderConfig.viewMatrix.entries);
                SubmitModelCommand(GXFifoCommand_MultiplyMat3x3, &directionMat3x3.entries);
            }
            else
            {
                SubmitModelCommand(GXFifoCommand_MultiplyMat3x3, &directionMat3x3.entries);
            }
        }
        // switch back to position+vector mode
        uint32_t endMode = 2;
        SubmitModelCommand(GXFifoCommand_SetMatrixMode, &endMode);
    }
    handler->instructionPointer += 3;
}

// I have no idea what this is, but it's texture related. I couldn't find any
// use of it in the game.
// 2 parameters: 1) index of material in model's material list, 2) unknown/unused
static void RenderCommand_13(Nitro3DRenderCommandHandler* handler, int modifier)
{
    if (!(handler->flags & (1 << RCH_FLAG_9)) && (handler->flags & (1 << RCH_FLAG_0)))
    {
        Matrix4x3 worldView;
        Nitro3D_GetCurrentPosDirMatrices(&worldView, NULL);

        // store onto the position+vector stack
        uint32_t storeMatrixPos = 30;
        SubmitModelCommand(GXFifoCommand_StoreMatrix, &storeMatrixPos);
        
        // if texcoord transform mode != 3 (vertex source), set it to 3
        if ((handler->pMaterialRenderData->paramTEXIMAGE_PARAMS & 0xc0000000) != 0xc0000000)
        {
            handler->pMaterialRenderData->paramTEXIMAGE_PARAMS &= ~0xc0000000;
            handler->pMaterialRenderData->paramTEXIMAGE_PARAMS |= 0xc0000000;
            SubmitModelCommand(GXFifoCommand_SetTexImageParams, &handler->pMaterialRenderData->paramTEXIMAGE_PARAMS);
        }

        int callbackStage = (handler->hooks[13] != NULL) ? handler->hookStages[13] : 0;
        unsigned int flagbit6;
        if (callbackStage == 1)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[13](handler);
            callbackStage = (handler->hooks[13] != NULL) ? handler->hookStages[13] : 0;
            flagbit6 = handler->flags & (1 << RCH_FLAG_6);
        }
        else
            flagbit6 = 0;
        
        if (flagbit6 == 0)
        {
            unsigned int materialWidth = handler->pMaterialRenderData->materialWidth;
            unsigned int materialHeight = handler->pMaterialRenderData->materialHeight;

            s_command13TextureMatrix.entries[0] = materialWidth * 0x8000;
            s_command13TextureMatrix.entries[5] = -materialHeight * 0x8000;
            s_command13TextureMatrix.entries[12] = materialWidth * 0x8000;
            s_command13TextureMatrix.entries[13] = materialHeight * 0x8000;
            SubmitModelCommand(GXFifoCommand_LoadMat4x4, s_command13TextureMatrix.entries);
        }

        if (callbackStage == 2)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[13](handler);
            callbackStage = (handler->hooks[13] != NULL) ? handler->hookStages[13] : 0;
            flagbit6 = handler->flags & (1 << RCH_FLAG_6);
        }
        else
            flagbit6 = 0;

        if (flagbit6 == 0)
        {
            unsigned int materialIdx = handler->instructionPointer[1];
            Nitro3DModelMaterials* materialData = handler->modelMaterials;
            Nitro3DMaterial* material = materialData->GetMaterialByIndex(materialIdx);

            if (material->flags & 0x2000)
            {
                intptr_t bit13addr = (intptr_t)(material + 1);
                if (!(material->flags & 2))
                    bit13addr += sizeof(Nitro3DMaterial::ExtensionData_Bit1);
                if (!(material->flags & 4))
                    bit13addr += sizeof(Nitro3DMaterial::ExtensionData_Bit2);
                if (!(material->flags & 8))
                    bit13addr += sizeof(Nitro3DMaterial::ExtensionData_Bit3);

                Nitro3DMaterial::ExtensionData_Bit13* extData = (Nitro3DMaterial::ExtensionData_Bit13*)bit13addr;
                SubmitModelCommand(GXFifoCommand_MultiplyMat4x4, extData->matrix.entries);
            }
        }

        if (callbackStage == 3)
        {
            handler->flags &= ~(1 << RCH_FLAG_6);
            handler->hooks[13](handler);
            flagbit6 = handler->flags & (1 << RCH_FLAG_6);
        }
        else
            flagbit6 = 0;

        if (flagbit6 == 0)
        {
            if (g_nitro3DRenderConfig.flags & (1 << RENDER_CONFIG_FLAG_0))
            {
                SubmitModelCommand(GXFifoCommand_TranslateMatrix, &g_nitro3DRenderConfig.objectRotationPosition.translation);
                SubmitModelCommand(GXFifoCommand_MultiplyMat3x3, &g_nitro3DRenderConfig.objectRotationPosition.rotation.entries);
                SubmitModelCommand(GXFifoCommand_MultiplyMat4x3, &worldView.entries);
            }
            else if (g_nitro3DRenderConfig.flags & (1 << RENDER_CONFIG_FLAG_1))
            {
                SubmitModelCommand(GXFifoCommand_MultiplyMat4x3, &worldView.entries);
            }
            else
            {
                const Matrix4x3* invView = Nitro3DRenderConfig::GetInverseViewMatrix();
                SubmitModelCommand(GXFifoCommand_MultiplyMat4x3, invView);
                SubmitModelCommand(GXFifoCommand_MultiplyMat4x3, &worldView.entries);
            }

            Matrix4x4 worldViewAgain;
            ReadModelView(&worldViewAgain, 3);
            SubmitModelCommand(GXFifoCommand_LoadMat4x4, worldViewAgain.entries);
            
            // casting to short then unsigned short is necessary to match assembly
            uint16_t xCoordIntPart = (short)((unsigned int)(worldViewAgain.entries[12] >> 4) >> 8);
            uint16_t yCoordIntPart = (short)((unsigned int)(worldViewAgain.entries[13] >> 4) >> 8);
            uint32_t texCoordsPacked = xCoordIntPart | (yCoordIntPart << 16);
            SubmitModelCommand(GXFifoCommand_SetTextureCoords, &texCoordsPacked);
        }
        uint32_t posVectorMode = 2;
        SubmitModelCommand(GXFifoCommand_SetMatrixMode, &posVectorMode);
        uint32_t retrievePos = 30;
        SubmitModelCommand(GXFifoCommand_GetMatrix, &retrievePos);
    }
    handler->instructionPointer += 3;
}

void Nitro3D_RenderMeshWithMaterial(Nitro3DModel* model, unsigned int materialIdx, unsigned int meshIdx, int bind)
{
#ifdef MODEL_ONLY
    BeginModel(model, nullptr, materialIdx, meshIdx, bind);
    return;
#endif
#ifdef DUAL
    ModelDraw draw(model, nullptr, materialIdx, meshIdx, bind);
#endif
    fix32_t upScale = model->upScale;
    if (upScale != 1 << 12) ScaleModel(upScale);

    if (bind && materialIdx < model->numMaterials)
    {
        Nitro3DMaterial* material = model->GetMaterialData()->GetMaterialByIndex(materialIdx);
        uint32_t polygon = material->paramPOLYGON_ATTR;
        if ((polygon & 0x1f0000) == 0) return;
        if (material->flags & 0x20) polygon &= ~0x1f0000;
        DrawMaterial(material->paramDIF_AMB, material->paramSPE_EMI, polygon,
            material->paramTEXIMAGE_PARAMS, material->texturePaletteVRAMOffset);

        if (material->flags & 1)
        {
            MaterialRenderData targetData = {};
            ReadTextureTransform(&targetData, material);
            targetData.materialWidth = material->width;
            targetData.materialHeight = material->height;
            targetData.materialScaleX = material->xScale;
            targetData.materialScaleY = material->yScale;
            if (g_nitro3DLoadMaterialTextureMatrixProcs[model->materialCallbackType])
                g_nitro3DLoadMaterialTextureMatrixProcs[model->materialCallbackType](&targetData);
        }
    }

    if (meshIdx < model->numMeshes)
    {
        Nitro3DNameList* meshList = model->GetMeshList();
        Nitro3DMesh* mesh = meshList->GetEntryFromu32Offset<Nitro3DMesh>(meshIdx);

        DrawMesh(mesh);
    }

    fix32_t downScale = model->downScale;
    if (downScale != 1 << 12) ScaleModel(downScale);
}
