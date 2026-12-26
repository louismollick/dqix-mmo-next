#include <globaldefs.h>
#include "GameState/GameState.h"
#include "Resource/Brightness.h"
#include "NitroSDK/Filesystem/FSInnerDefs.h"




struct GlobalFlags_02012de8 { unsigned int bits_0_; };

extern "C" void* func_020d6c00(void);
extern "C" void* func_0202ae18(void);
extern "C" int IsLocalWirelessOn_0202b7d8(int* wireless);
extern "C" int func_02046708(struct GlobalFlags_02012de8* arg0, unsigned int arg1);
extern "C" void func_020bbdcc(int arg0);
extern "C" void SleepUntilWoken_020ce89c(int wakeCauses, int arg1, int arg2);
extern "C" int SetScreenPower_020cedc0(int isOn);
extern "C" int GetResources_0200fb8c(int* gameState);
extern "C" void CloseGestureMenu_ov017_02199e98(void* gameResources);
extern "C" int func_020cede0(void);

// USA: UpdateLidSleep_02012de8
extern "C" ARM void UpdateLidSleep_02012de8(void) {
    struct GlobalFlags_02012de8* globalFlags = (struct GlobalFlags_02012de8*)func_020d6c00();
    int* wireless = (int*)func_0202ae18();

    int isLidClosed = (*(volatile unsigned short*)0x027fffa8 & 0x8000) >> 15;
    if (isLidClosed) {
        if (IsLocalWirelessOn_0202b7d8(wireless) && !func_02046708(globalFlags, 0x1000000)) {
            goto skipFirst;
        }
        if (!func_02046708(globalFlags, 0x80)) {
            func_020bbdcc(0);
            SleepUntilWoken_020ce89c(0xc, 0, 0);
            func_020bbdcc(0x7f);
            return;
        }
    skipFirst:
        if (!func_02046708(globalFlags, 0x400000)) {
            SetScreenPower_020cedc0(0);
        }
        if (!IsLocalWirelessOn_0202b7d8(wireless)) return;
        if (func_02046708(globalFlags, 0x1000000)) return;
        {
            int gameResources = GetResources_0200fb8c((int*)GameState::GetInstance());
            if (gameResources == 0) return;
            CloseGestureMenu_ov017_02199e98((void*)gameResources);
        }
        return;
    }

    if (func_020cede0()) return;
    SetScreenPower_020cedc0(1);
    {
        int gameResources = GetResources_0200fb8c((int*)GameState::GetInstance());
        if (gameResources == 0) return;
        WriteBrightnessToHardware((GameResources*)gameResources);
    }
}
