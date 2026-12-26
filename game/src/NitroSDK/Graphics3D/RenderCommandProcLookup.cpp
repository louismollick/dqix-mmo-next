#include "NitroSDK/Graphics3D/Internal.h"

void Nitro3Di_BoneMatrixScaleCalculationProcType0(BoneMatrixRenderData*, Nitro3DBoneMatrix::Scaling*, uint8_t*, int);
void Nitro3Di_BoneMatrixScaleCalculationProcType1(BoneMatrixRenderData*, Nitro3DBoneMatrix::Scaling*, uint8_t*, int);
void Nitro3Di_BoneMatrixScaleCalculationProcType2(BoneMatrixRenderData*, Nitro3DBoneMatrix::Scaling*, uint8_t*, int);

void Nitro3Di_MaterialTextureMatrixLoadProcType0(MaterialRenderData* renderData);
void Nitro3Di_MaterialTextureMatrixLoadProcType1(MaterialRenderData* renderData);
void Nitro3Di_MaterialTextureMatrixLoadProcType2(MaterialRenderData* renderData);
void Nitro3Di_MaterialTextureMatrixLoadProcType3(MaterialRenderData* renderData);

void (*g_nitro3DPopulateBoneMatrixScalingProcs[])(BoneMatrixRenderData*, Nitro3DBoneMatrix::Scaling*, uint8_t*, int) =
{
    &Nitro3Di_BoneMatrixScaleCalculationProcType0,
    &Nitro3Di_BoneMatrixScaleCalculationProcType1,
    &Nitro3Di_BoneMatrixScaleCalculationProcType2
};

void (*g_nitro3DLoadMaterialTextureMatrixProcs[])(MaterialRenderData*) =
{
    &Nitro3Di_MaterialTextureMatrixLoadProcType0,
    &Nitro3Di_MaterialTextureMatrixLoadProcType1,
    &Nitro3Di_MaterialTextureMatrixLoadProcType2,
    &Nitro3Di_MaterialTextureMatrixLoadProcType3
};