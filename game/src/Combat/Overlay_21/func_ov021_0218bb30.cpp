#define R(j,u) (u)
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "GameState/Field3b0.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "NitroSDK/Graphics.h"



struct Struct_ov021_0218bb30
{
    char unknown_0_[0x40];
    void* pCreationMenu_40_;
};

extern "C" void ResetGeometryEngine_020c52e8();
extern "C" void ResetMatrixStacks_020c5414();
extern "C" void UpdateCamera_0202e0a4(void* camera);
extern "C" void func_ov009_02184c30(void* arg0);
extern "C" void DrawCompanionCreationMenu2D_ov009_02184bbc(void* menu);
extern "C" void* func_0203bd08();
extern "C" void CleanInvalidateOAMBuffers_0203bd88(void* arg0);
extern "C" void Swap3DBuffers_020d86d0(int keepTranslucentOrder, int useWDepth);

// USA: DrawHeroCreationScene_ov021_0218bb30
extern "C" ARM void DrawHeroCreationScene_ov021_0218bb30(Struct_ov021_0218bb30* scene)
{
    GameState* gameState = GameState::GetInstance();
    void* camera = func_020100bc(gameState);
    ResetGeometryEngine_020c52e8();
    ResetMatrixStacks_020c5414();
    DISP3DCNT = (DISP3DCNT & ~0x3000) | 8;
    DISP3DCNT = (DISP3DCNT & ~0x3000) | 0x10;
    DISP3DCNT = (DISP3DCNT & ~0x3000) | 0x20;
    if (camera != NULL)
        UpdateCamera_0202e0a4(camera);
    Nitro3DRenderConfig::SubmitToFifo();
    func_ov009_02184c30(scene->pCreationMenu_40_);
    DrawCompanionCreationMenu2D_ov009_02184bbc(scene->pCreationMenu_40_);
    CleanInvalidateOAMBuffers_0203bd88(func_0203bd08());
    Swap3DBuffers_020d86d0(1, 0);
}
