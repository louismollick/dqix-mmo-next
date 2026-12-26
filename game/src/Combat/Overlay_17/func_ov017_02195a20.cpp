#include <globaldefs.h>
#include "Graphics/LightingManager.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "NitroSDK/Graphics.h"
#include "Resource/Brightness.h"




struct GlobalFlags_02012de8;
struct QueueNode_02015438;

unsigned long long GetCurrentTimestamp(void);
extern "C" GlobalFlags_02012de8* func_020d6c00();
extern "C" int func_02046708(struct GlobalFlags_02012de8* arg0, unsigned int arg1);
extern "C" void* func_0202ae18(void);
extern "C" void ResetGeometryEngine_020c52e8();
extern "C" void ResetMatrixStacks_020c5414();
extern "C" void DrawWithFixedView_ov017_02195ecc(unsigned char* resources, int drawFlags);
extern "C" void UpdateGameStateCamera_ov017_021959ec(void* arg0);
extern "C" void SetGraphicsDMAChannel_020c3a0c(int dmaChannel);
extern "C" void DrawField3D_ov017_02195bbc(unsigned char* gameResources);
extern "C" int GetQueueHeadType_02046b24(struct QueueNode_02015438** queue);
extern "C" int IsNotLocalWirelessGuest_0202c508(void* wireless);
extern "C" int IsLocalWirelessGuest_0202c540(void* wireless);
extern "C" void SleepOrCycleCurrentContext_020d9834(int milliseconds);
extern "C" void DrawField2D_ov017_021960b8(unsigned char* resources);

// USA: DrawGameFrame_ov017_02195a20
extern "C" ARM void DrawGameFrame_ov017_02195a20(unsigned char* gameResources) {
 enum {Enum_ov017_02195a20_17546=0x448a,Enum_ov017_02195a20_14076=0x36fc};
    GetCurrentTimestamp();
    GlobalFlags_02012de8* globalFlags = func_020d6c00();
    void* wireless = func_0202ae18();
    ResetGeometryEngine_020c52e8();
    ResetMatrixStacks_020c5414();
    Nitro3DRenderConfig::Reset();
    DISP3DCNT = (DISP3DCNT & ~0x3000) | 8;
    DISP3DCNT = (DISP3DCNT & ~0x3000) | 0x10;
    if (TestFlags04((GameResources*)gameResources, 0x2000)) {
        DISP3DCNT &= 0xcfdf;
    } else {
        DISP3DCNT = (DISP3DCNT & ~0x3000) | 0x20;
    }
    if (gameResources[Enum_ov017_02195a20_17546] == 0) {
        DrawWithFixedView_ov017_02195ecc(gameResources, 1);
    }
    UpdateGameStateCamera_ov017_021959ec(gameResources);
    Nitro3DRenderConfig::SubmitToFifo();
    LightingManager::GetInstance()->SubmitToRenderConfig();

    int isWirelessJoinActive = func_02046708(globalFlags, 0x800000);
    if (isWirelessJoinActive) {
        SetGraphicsDMAChannel_020c3a0c(-1);
    }
    DrawField3D_ov017_02195bbc(gameResources);
    if (isWirelessJoinActive) {
        SetGraphicsDMAChannel_020c3a0c(0);
    }
    if (GetQueueHeadType_02046b24(*(QueueNode_02015438***)(gameResources + Enum_ov017_02195a20_14076)) == 0x16) {
        DrawWithFixedView_ov017_02195ecc(gameResources, 2);
    }
    if (isWirelessJoinActive) {
        while (1) {
            int scanline = VCOUNT;
            if (IsNotLocalWirelessGuest_0202c508(wireless) && scanline < 0xd2) break;
            if (IsLocalWirelessGuest_0202c540(wireless) && (scanline < 0xbe || scanline > 0xf0)) break;
            SleepOrCycleCurrentContext_020d9834(0);
        }
    }
    DrawField2D_ov017_021960b8(gameResources);
    if (gameResources[Enum_ov017_02195a20_17546] != 0) {
        DrawWithFixedView_ov017_02195ecc(gameResources, 1);
    }
}
