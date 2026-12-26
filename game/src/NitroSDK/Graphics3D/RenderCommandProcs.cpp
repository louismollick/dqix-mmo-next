#include "NitroSDK/Graphics3D/Internal.h"

void Nitro3Di_BoneMatrixScaleCalculationProcType0(BoneMatrixRenderData* renderData, Nitro3DBoneMatrix::Scaling* scaling, uint8_t* ip, int boneMatrixFlags)
{
    if (boneMatrixFlags & 4) // bone matrix has no scaling data
        renderData->flags |= 1;
    else
    {
        renderData->scale_v0.x = scaling->x;
        renderData->scale_v0.y = scaling->y;
        renderData->scale_v0.z = scaling->z;
    }

    renderData->flags |= 0x18;
}

void Nitro3Di_BoneMatrixScaleCalculationProcType1(BoneMatrixRenderData* renderData, Nitro3DBoneMatrix::Scaling* scaling, uint8_t* ip, int boneMatrixFlags)
{
    int thirdArg = ip[3];
    if (boneMatrixFlags & 4) // no scaling
    {
        renderData->flags |= 1;
        if (thirdArg & 2)
        {
            unsigned int thisBoneIdx = ip[1];
            g_nitro3DActiveRenderCommandHandler->boneMatrixBitfield[thisBoneIdx >> 5] |= (1 << (thisBoneIdx & 0x1f));
        }
    }
    else
    {
        renderData->scale_v0.x = scaling->x;
        renderData->scale_v0.y = scaling->y;
        renderData->scale_v0.z = scaling->z;
        if (thirdArg & 2)
        {
            unsigned int thisBoneIdx = ip[1];
            g_nitro3DActiveRenderCommandHandler->boneMatrixBitfield[thisBoneIdx >> 5] &= ~(1 << (thisBoneIdx & 0x1f));
            g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx].vec1.x = scaling->x_v2;
            g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx].vec1.y = scaling->y_v2;
            g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx].vec1.z = scaling->z_v2;
        }
    }

    if (thirdArg & 1)
    {
        unsigned int parentBoneIdx = ip[2];
        renderData->flags |= 0x20;
        if (g_nitro3DActiveRenderCommandHandler->boneMatrixBitfield[parentBoneIdx >> 5] & (1 << (parentBoneIdx & 0x1f)))
        {
            renderData->flags |= 8;
        }
        else
        {
           renderData->scale_v1 = g_nitro3DSkinningEquationBuffer.scaleVectors[parentBoneIdx].vec1;
        }
    }

    renderData->flags |= 0x10;
}

void Nitro3Di_BoneMatrixScaleCalculationProcType2(BoneMatrixRenderData* renderData, Nitro3DBoneMatrix::Scaling* scaling, uint8_t* ip, int boneMatrixFlags)
{
    unsigned int thisBoneIdx = ip[1];
    unsigned int parentBoneIdx = ip[2];
    if (boneMatrixFlags & 4) // no scaling
    {
        renderData->flags |= 1; // no scaling
        if (g_nitro3DActiveRenderCommandHandler->boneMatrixBitfield[parentBoneIdx >> 5] & (1 << (parentBoneIdx & 0x1f)))
        {
            g_nitro3DActiveRenderCommandHandler->boneMatrixBitfield[thisBoneIdx >> 5] |= (1 << (thisBoneIdx & 0x1f));
            renderData->flags |= 0x18;
        }
        else
        {
            Nitro3DSkinningScale* parent = &g_nitro3DSkinningEquationBuffer.scaleVectors[parentBoneIdx];
            func_020ca408(parent, &g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx], sizeof(Nitro3DSkinningScale));
            // copy to scale2 and scale3
            func_020ca408(parent, &renderData->scale_v1, 2 * 3 * sizeof(fix32_t));
        }
    }
    else
    {
        renderData->scale_v0.x = scaling->x;
        renderData->scale_v0.y = scaling->y;
        renderData->scale_v0.z = scaling->z;
        if (g_nitro3DActiveRenderCommandHandler->boneMatrixBitfield[parentBoneIdx >> 5] & (1 << (parentBoneIdx & 0x1f)))
        {
            func_020ca408(scaling, &g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx], 2 * 3 * sizeof(fix32_t));
            g_nitro3DActiveRenderCommandHandler->boneMatrixBitfield[thisBoneIdx >> 5] &= ~(1 << (thisBoneIdx & 0x1f));
            renderData->flags |= 0x18;
        }
        else
        {
            g_nitro3DActiveRenderCommandHandler->boneMatrixBitfield[thisBoneIdx >> 5] &= ~(1 << (thisBoneIdx & 0x1f));
            g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx].vec0.x = ((int64_t)scaling->x * (int64_t)g_nitro3DSkinningEquationBuffer.scaleVectors[parentBoneIdx].vec0.x) >> 12;
            g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx].vec0.y = ((int64_t)scaling->y * (int64_t)g_nitro3DSkinningEquationBuffer.scaleVectors[parentBoneIdx].vec0.y) >> 12;
            g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx].vec0.z = ((int64_t)scaling->z * (int64_t)g_nitro3DSkinningEquationBuffer.scaleVectors[parentBoneIdx].vec0.z) >> 12;
            g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx].vec1.x = ((int64_t)scaling->x_v2 * (int64_t)g_nitro3DSkinningEquationBuffer.scaleVectors[parentBoneIdx].vec1.x) >> 12;
            g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx].vec1.y = ((int64_t)scaling->y_v2 * (int64_t)g_nitro3DSkinningEquationBuffer.scaleVectors[parentBoneIdx].vec1.y) >> 12;
            g_nitro3DSkinningEquationBuffer.scaleVectors[thisBoneIdx].vec1.z = ((int64_t)scaling->z_v2 * (int64_t)g_nitro3DSkinningEquationBuffer.scaleVectors[parentBoneIdx].vec1.z) >> 12;
            func_020ca408(&g_nitro3DSkinningEquationBuffer.scaleVectors[parentBoneIdx], &renderData->scale_v1, 2 * 3 * sizeof(fix32_t));
        }
    }
}

extern "C" void SubmitTextureTransform(const MaterialRenderData* material, unsigned type);

static void SubmitRotatableTexture(MaterialRenderData* material, unsigned type)
{
    // Only the last aspect ratio is observable after the draw. Keep the
    // divider operands, quotient and remainder for subsequent game reads.
    if (!(material->flags & 2))
    {
        fix32_QueueComputeQuotient(material->materialWidth << 12, material->materialHeight << 12);
        fix32_GetDivisionResult();
    }
    SubmitTextureTransform(material, type);
}

void Nitro3Di_MaterialTextureMatrixLoadProcType0(MaterialRenderData* material)
{
    SubmitRotatableTexture(material, 0);
}

void Nitro3Di_MaterialTextureMatrixLoadProcType1(MaterialRenderData* material)
{
    SubmitTextureTransform(material, 1);
}

void Nitro3Di_MaterialTextureMatrixLoadProcType2(MaterialRenderData* material)
{
    SubmitRotatableTexture(material, 2);
}

void Nitro3Di_MaterialTextureMatrixLoadProcType3(MaterialRenderData* material)
{
    // This convention also fills absent components in the bound material.
    if (material->flags & 1) material->extensionScaleX = material->extensionScaleY = 4096;
    if (material->flags & 2)
    {
        material->rotationCosine = 4096;
        material->rotationSine = 0;
    }
    if (material->flags & 4) material->translateX = material->translateY = 0;
    SubmitRotatableTexture(material, 3);
}
