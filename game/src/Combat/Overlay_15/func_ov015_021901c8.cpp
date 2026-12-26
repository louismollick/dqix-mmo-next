#include "Graphics/Draw.h"
#define R(j,u) (u)
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "Resource/Brightness.h"
#include "NitroSDK/Graphics.h"
#include "NitroSDK/Matrix.h"

struct Struct_ov015_02193d38
{
    unsigned short edgeColors_0_[8];
};

extern "C" void ResetGeometryEngine_020c52e8();
extern "C" void ResetMatrixStacks_020c5414();
extern "C" void func_020c555c(int arg0);
extern "C" void* func_020100bc(GameState* arg0);
extern "C" void UpdateCamera_0202e0a4(void* camera);
extern "C" void WriteAndLoadViewMatrix_020c57d4(int eyePosition, int upDirection, int targetPosition, int isLoadedAsPositionVector, void* outMatrix);
extern "C" void SetOrthographicProjection_020c5770(int top, int bottom, int left, int right, int nearPlane, int farPlane, int matrixScale, int isLoadedAsProjection, void* projectionMatrix);
extern "C" void Swap3DBuffers_020d86d0(int keepTranslucentOrder, int useWDepth);
extern "C" void func_ov015_02190348(void* arg0);
extern "C" void RedrawViewerMenu_ov015_02190428(void* scene);
extern "C" void DrawViewerInfoText_ov015_0219050c(void* scene);

extern const Struct_ov015_02193d38 data_ov015_02193d38;
extern const Vector3fix data_ov015_02193d14;
extern const Vector3fix data_ov015_02193d2c;

// USA: DrawCharaViewer_ov015_021901c8
extern "C" ARM void DrawCharaViewer_ov015_021901c8(void* scene)
{
    GameState* gameState = GameState::GetInstance();
    if (gameState == NULL)
        return;
    ResetGeometryEngine_020c52e8();
    ResetMatrixStacks_020c5414();
    Nitro3DRenderConfig::Reset();
    DISP3DCNT = (DISP3DCNT & ~0x3000) | 8;
    DISP3DCNT = (DISP3DCNT & ~0x3000) | 0x10;
    DISP3DCNT = (DISP3DCNT & ~0x3000) | 0x20;
    {
        Struct_ov015_02193d38 edgeColorTable = data_ov015_02193d38;
        func_020c555c((int)edgeColorTable.edgeColors_0_);
    }
    void* camera = func_020100bc(gameState);
    if (camera != NULL)
        UpdateCamera_0202e0a4(camera);
    Nitro3DRenderConfig::SubmitToFifo();
    func_ov015_02190348(scene);
    ResetGeometryEngine_020c52e8();
    ResetMatrixStacks_020c5414();
    Draw::mode(0);
    {
        Vector3fix targetPosition = data_ov015_02193d14;
        Vector3fix eyePosition = {0};
        Vector3fix upDirection = data_ov015_02193d2c;
        WriteAndLoadViewMatrix_020c57d4((int)&eyePosition, (int)&upDirection, (int)&targetPosition, 1, NULL);
    }
    SetOrthographicProjection_020c5770(0, 0xc0000, 0, 0x100000, -0x400000, 0x400000, 0x400000, 1, NULL);
    Draw::mode(2);
    RedrawViewerMenu_ov015_02190428(scene);
    DrawViewerInfoText_ov015_0219050c(scene);
    Swap3DBuffers_020d86d0(1, 0);
    UpdateAndApplyBrightness((GameResources*)scene);
}
