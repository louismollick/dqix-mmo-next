#include <globaldefs.h>
#include "NitroSDK/Matrix.h"
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"
#include "Resource/Brightness.h"


struct Struct_02057a6c;

extern "C" void __clear(void* arg0, int arg1);
extern "C" void SetRenderConfigView_ov017_02196048(int*, int*, int*);
extern "C" Struct_02057a6c* GetEffectManager_02057924(void);
extern "C" void func_020ca4b4(const void* arg0, void* arg1, int arg2);
extern "C" void DrawFixedViewEffects_02057a6c(Struct_02057a6c* effectManager);
extern "C" void func_ov017_021a3af0(int arg0);

extern const Vector3fix gFixedViewCameraEyePosition_ov017_021d6420;
extern const Vector3fix gFixedViewCameraUpVector_ov017_021d642c;

struct Struct_ov017_02195ecc {
    unsigned int unknown_0_[2];
    char unknown1_8_[0x36fc - 0x8];
    int unknown_36fc_;
};

// USA: DrawWithFixedView_ov017_02195ecc
extern "C" ARM void DrawWithFixedView_ov017_02195ecc(Struct_ov017_02195ecc* resources, unsigned int drawFlags) {
    if (drawFlags == 0) {
        return;
    }

    Vector3fix savedEye = g_nitro3DRenderConfig.eyeVector;
    Vector3fix savedUp = g_nitro3DRenderConfig.upVector;
    Vector3fix savedTarget = g_nitro3DRenderConfig.targetVector;
    Matrix4x4 savedProjection = g_nitro3DRenderConfig.projectionMatrix;
    Vector3fix fixedEye = gFixedViewCameraEyePosition_ov017_021d6420;
    Vector3fix fixedTarget;
    __clear(&fixedTarget, sizeof(fixedTarget));
    Vector3fix fixedUp = gFixedViewCameraUpVector_ov017_021d642c;

    Mat4x4_WriteProjectionUnknown(0xe000, -0x22000, -0x20000, 0x20000, 0x1000, 0x190000, 0x1000,
                                  &g_nitro3DRenderConfig.projectionMatrix);
    g_nitro3DRenderConfig.flags &= ~((1 << RENDER_CONFIG_FLAG_4) | (1 << RENDER_CONFIG_FLAG_6));
    SetRenderConfigView_ov017_02196048((int*)&fixedEye, (int*)&fixedUp, (int*)&fixedTarget);
    Nitro3DRenderConfig::SubmitToFifo();

    if (drawFlags & 1) {
        Struct_02057a6c* effectManager = GetEffectManager_02057924();
        if (TestFlags04((GameResources*)(resources->unknown_0_), 0x20) == 0) {
            DrawFixedViewEffects_02057a6c(effectManager);
        }
    }
    if (drawFlags & 2) {
        func_ov017_021a3af0(resources->unknown_36fc_);
    }

    SetRenderConfigView_ov017_02196048((int*)&savedEye, (int*)&savedUp, (int*)&savedTarget);
    func_020ca4b4(&savedProjection, &g_nitro3DRenderConfig.projectionMatrix, sizeof(Matrix4x4));
    g_nitro3DRenderConfig.flags &= ~((1 << RENDER_CONFIG_FLAG_4) | (1 << RENDER_CONFIG_FLAG_6));
    Nitro3DRenderConfig::SubmitToFifo();
}
