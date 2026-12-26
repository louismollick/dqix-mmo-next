#include "host.h"
#include <globaldefs.h>
#include "Combat/MapDisplay.h"
#include "Filesystem/BackgroundLoader.h"
#include "GameState/GameState.h"
#include "NitroSDK/BGBases.h"
#include "NitroSDK/Cache.h"
#include "NitroSDK/LoadToVRAM.h"
#include "std_library_functions.h"
#include "Graphics/BGLayer.h"
#include "Filesystem/FileIO.h"

struct Struct_ov001_0215e5b0 {
    char unknown_0_[0x2c];
    void* pPaletteFile_2c_;
};

extern "C" struct Struct_ov001_0215e5b0* GetResources_0200fb8c(int* gameState);
extern "C" void func_ov001_0215e758(int arg0, int arg1, int arg2, int arg3, int arg4);
extern "C" void func_ov001_0215e78c(int arg0, int arg1, int arg2, int arg3, int arg4);


// USA: RunSetUpTextScreenScriptCommand_ov001_0215e5b0
extern "C" ARM int RunSetUpTextScreenScriptCommand_ov001_0215e5b0(void) {
    BackgroundLoader::AddLockGlobal();
    BackgroundLoader::FreeAllocationsGlobal();
    struct Struct_ov001_0215e5b0* gameResources = GetResources_0200fb8c((int*)GameState::GetInstance());

    char* characterData = (char*)(g_fileScratchSpace);
    volatile unsigned int* subDisplayControl = (volatile unsigned int*)0x4001000;
    *subDisplayControl = (*subDisplayControl & ~0x1f00) | 0x300;
    func_ov001_0215e758(0, 0, 0xe, 0, 0);
    func_ov001_0215e78c(0, 0, 0xf, 0, 0);

    volatile unsigned short* subBGControls = (volatile unsigned short*)0x4001008;
    subBGControls[0] = (subBGControls[0] & ~3);
    subBGControls[1] = (subBGControls[1] & ~3) | 1;
    subBGControls[2] = (subBGControls[2] & ~3) | 2;
    subBGControls[3] = (subBGControls[3] & ~3) | 3;

    *(volatile unsigned int*)0x4000010 = 0;
    *(volatile unsigned int*)0x4000014 = 0;
    *(volatile unsigned short*)0x4001050 = 0;

    struct BGLayer_02020cb8 bgLayer;
    ((BGLayer*)(&bgLayer))->Reset();
    bgLayer.isSubScreen_1c_0_ = 1;
    ((BGLayer*)(&bgLayer))->ProcessGraphicsFile((const void*)gameResources->pPaletteFile_2c_, (SafeAllocator*)0, 0);

    unsigned int characterDataSize = 0x6400;
    memset(characterData, 0, characterDataSize);
    memset(characterData + 0x20, 0x11111111, 0x20);
    host_map_row(nullptr, characterData + 0x20, 0x20, 0x11);
    CleanInvalidateCacheRange((const void*)(characterData), characterDataSize);
    LoadToSubBG0CharacterData(characterData, 0, characterDataSize);

    unsigned short* screenEntry = (unsigned short*)GetSubBG0ScreenBase();
    unsigned short tileIndex = 3;
    host_tile_run(screenEntry, 0x300, tileIndex, true);
    for (unsigned short i = 0; i < 0x300; i++) {
        *screenEntry++ = tileIndex;
        tileIndex++;
    }

    screenEntry = (unsigned short*)GetSubBG1ScreenBase();
    host_tile_run(screenEntry, 0x300, 1, false);
    for (unsigned short i = 0; i < 0x300; i++) {
        *screenEntry++ = 1;
    }

    BackgroundLoader::RemoveLockGlobal();
    return 1;
}
