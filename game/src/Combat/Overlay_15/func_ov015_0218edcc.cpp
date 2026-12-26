#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "World/Object3D.h"
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "NitroSDK/Graphics.h"

struct Struct_ov015_0218c03c_2
{
    char pScene_0_[0x24];
    Object3D* pModelObjects_24_;
    char unknown_28_[0x34 - 0x28];
    unsigned short triangleCount_34_;
    unsigned short quadCount_36_;
};

// USA: func_ov015_0218edcc
extern "C" ARM void func_ov015_0218edcc(Struct_ov015_0218c03c_2* arg0)
{
    Draw::push();
    arg0->pModelObjects_24_->Draw(false);
    Nitro3DRenderConfig::SubmitToFifo();
    Draw::pop(1);
    arg0->triangleCount_34_ = arg0->quadCount_36_ = 0;
    arg0->triangleCount_34_ = arg0->pModelObjects_24_->pModel_->rawInternalModel_->numTriangles;
    arg0->quadCount_36_ = arg0->pModelObjects_24_->pModel_->rawInternalModel_->numQuads;
}
