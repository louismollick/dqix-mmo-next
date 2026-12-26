#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "Memory/SafeAllocator.h"

extern "C" void* func_0202ae18(void);
extern "C" void func_0200f3a4(void*);
extern "C" void MapVRAMBanksToMainBG(int v);
extern "C" void SetMainDisplayAndBGMode_020c391c(int displayMode, int bgMode, int isBG03D);
extern "C" void SetSubBGMode_020c3984(unsigned int bgMode);
extern "C" void Set3DClearColorAndDepth_020c5588(int color, int alpha, int depth, int polygonId, int isFogEnabled);
extern "C" unsigned char GetGameMode_0200fb9c(char* gameState);
extern "C" void SetOrthographicProjection_020c5770(int top, int bottom, int left, int right, int nearPlane, int farPlane, int matrixScale, int isLoadedAsProjection, void* projectionMatrix);

struct Struct_ov020_0218b5a0 {
    char unknown_0_[0x8];
    int unknown_8_;
    char unknown1_c_[0x470 - 0xc];
    SafeAllocator unknown_470_;
    SafeAllocator unknown_484_;
    char unknown_498_[0x4ec - 0x498];
    int unknown_4ec_;
    int unknown_4f0_;
    int unknown_4f4_;
    char unknown_4f8_[0x4fc - 0x4f8];
    int unknown_4fc_;
    int unknown_500_;
};

// USA: func_ov020_0218b5a0
extern "C" ARM void func_ov020_0218b5a0(struct Struct_ov020_0218b5a0* arg0) {
    char* var0 = (char*)GameState::GetInstance();
    func_0202ae18();
    func_0200f3a4(var0);
    MapVRAMBanksToMainBG(4);

    volatile unsigned int* var1 = (volatile unsigned int*)0x4000000;
    *var1 = *var1 & ~0x7000000;
    *var1 = *var1 & ~0x38000000;
    SetMainDisplayAndBGMode_020c391c(1, 0, 1);
    SetSubBGMode_020c3984(0);

    volatile unsigned short* var2 = (volatile unsigned short*)0x4000008;
    var2[0] = var2[0] & ~0x3;
    var2[1] = (var2[1] & ~0x3) | 0x1;
    Set3DClearColorAndDepth_020c5588(0, 0, 0x7fff, 0x3f, 0);

    if (GetGameMode_0200fb9c(var0) == 6) {
        Set3DClearColorAndDepth_020c5588(0, 0x1f, 0x7fff, 0, 0);
    }

    SetOrthographicProjection_020c5770(0, 0xc0000, 0, 0x100000, -0x400000, 0x400000, 0x400000, 1, 0);

    Draw::store(0);
    *(volatile unsigned short*)0x4000304 = *(volatile unsigned short*)0x4000304 & ~0x8000;
    Draw::viewport(0xbfff0000);

    arg0->unknown_470_.ResetAllocatorPointer();
    arg0->unknown_484_.ResetAllocatorPointer();

    arg0->unknown_8_ = 0;
    arg0->unknown_500_ = 0;
    arg0->unknown_4f0_ = 0;
    arg0->unknown_4ec_ = 0;
    arg0->unknown_4fc_ = 0;
    arg0->unknown_4f4_ = 0;
}
