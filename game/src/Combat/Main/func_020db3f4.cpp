#include "host.h"
#include <globaldefs.h>
#include "std_library_functions.h"
#include "NitroSDK/Cache.h"


struct Struct_020db3f4_3;
extern "C" void SetLoadingIndicatorBrightness_020db844(struct Struct_020db3f4_3* indicator, int isSubScreen, int brightness, int duration);

extern "C" void* func_020d6c00(void);

extern "C" void SetGlobalFlags_020466e4(unsigned int* globalFlags, unsigned int mask);

extern "C" int GetOBJVRAMSize_020937f0(int isSubScreen);

struct Struct_020db3a8;
extern "C" int func_020db3a8(struct Struct_020db3a8* arg0);

void CleanCacheRange(const void* addr, unsigned int size);

extern "C" void ClearScreenOAM_020db304(int indicator, int isSubScreen);

struct Struct_020db3f4_2;
extern "C" void ResetLoadingSlime_020dde64(struct Struct_020db3f4_2* slime);

struct Struct_020de0ec;
extern "C" void PickLoadingSlimeColor_020de0ec(struct Struct_020de0ec* slime);

typedef void* (*Type_01ff8b48_4)(void);
extern Type_01ff8b48_4 gGetOBJVRAMAddressProcs_020f28e4[];

typedef void (*Type_ov031_02220af0_2)(void*, int, unsigned int);
extern Type_ov031_02220af0_2 gLoadToObjVRAMProcs_020f28ec[];
extern Type_ov031_02220af0_2 gLoadToObjStandardPaletteProcs_020f28dc[];

typedef int (*Type_01ff8b48_5)(void);
extern Type_01ff8b48_5 gReadScreenLayersProcs_020f28fc[];

struct Struct_020db3f4 {
    unsigned char unknown_0_[0x3c];
    unsigned char isSubScreen_3c_;
    unsigned char unknown_3d_[0x40 - 0x3d];
    void* pCharacterData_40_;
    unsigned int characterDataSize_44_;
    void* pPaletteData_48_;
    unsigned int paletteDataSize_4c_;
    unsigned char unknown_50_[0x51 - 0x50];
    unsigned char isDisplayed_51_;
    unsigned char unknown_52_[0x53 - 0x52];
    unsigned char isScreenBlanked_53_;
    unsigned char unknown_54_[0x58 - 0x54];
    unsigned int displayScreenLayers_58_;
    unsigned char unknown_5c_[0x64 - 0x5c];
    unsigned char isOBJLayerAlreadyShown_64_;
    unsigned char unknown_65_[0x6a - 0x65];
    short brightness_6a_;
    unsigned char unknown_6c_[0x6e - 0x6c];
    unsigned short animationFrame_6e_;
    unsigned char slimes_70_[3][0x28];
};

// USA: ShowLoadingIndicator_020db3f4
extern "C" ARM void ShowLoadingIndicator_020db3f4(struct Struct_020db3f4* indicator) {
    if (indicator->isDisplayed_51_ != 0) {
        return;
    }

    SetLoadingIndicatorBrightness_020db844((struct Struct_020db3f4_3*)indicator, indicator->isSubScreen_3c_, indicator->brightness_6a_, 0);
    indicator->isDisplayed_51_ = 1;

    SetGlobalFlags_020466e4((unsigned int*)func_020d6c00(), 0x8000);

    int objVRAMSize = GetOBJVRAMSize_020937f0(indicator->isSubScreen_3c_);
    int slimeCharacterDataOffset = objVRAMSize - 0xb80;
    int paletteOffset = 0x1e0;
    int backdropCharacterDataOffset = objVRAMSize - 0x800;

    if (func_020db3a8((struct Struct_020db3a8*)indicator) != 0) {
        paletteOffset = 0x1c0;
    }

    void* objVRAM = gGetOBJVRAMAddressProcs_020f28e4[indicator->isSubScreen_3c_]();

    CleanInvalidateCacheRange((const void*)(indicator->pCharacterData_40_), indicator->characterDataSize_44_);
    gLoadToObjVRAMProcs_020f28ec[indicator->isSubScreen_3c_](indicator->pCharacterData_40_, slimeCharacterDataOffset, indicator->characterDataSize_44_);
    CleanCacheRange(indicator->pCharacterData_40_, indicator->characterDataSize_44_);

    char* backdropCharacterData = (char*)objVRAM + backdropCharacterDataOffset;
    // The upload below copies VRAM onto itself, so record the fill here.
    int fill = -1;
    if (indicator->isScreenBlanked_53_ == 0 || indicator->brightness_6a_ == 0)
        fill = 0;
    else if (indicator->brightness_6a_ == -16)
        fill = 0xff;
    else if (indicator->brightness_6a_ == 16)
        fill = 0xee;
    if (fill >= 0) {
        host_map_row(nullptr, backdropCharacterData, 0x800, fill);
        memset(backdropCharacterData, fill, 0x800);
    }

    CleanInvalidateCacheRange((const void*)(backdropCharacterData), 0x800);
    gLoadToObjVRAMProcs_020f28ec[indicator->isSubScreen_3c_](backdropCharacterData, backdropCharacterDataOffset, 0x800);
    CleanCacheRange(backdropCharacterData, 0x800);

    CleanInvalidateCacheRange((const void*)(indicator->pPaletteData_48_), indicator->paletteDataSize_4c_);
    gLoadToObjStandardPaletteProcs_020f28dc[indicator->isSubScreen_3c_](indicator->pPaletteData_48_, paletteOffset, indicator->paletteDataSize_4c_);
    CleanCacheRange(indicator->pPaletteData_48_, indicator->paletteDataSize_4c_);

    ClearScreenOAM_020db304((int)indicator, indicator->isSubScreen_3c_);

    indicator->animationFrame_6e_ = 0;
    for (int i = 0; i < 3; i++) {
        unsigned char* slimeBase = indicator->slimes_70_[0];
        unsigned char* slime = slimeBase + i * 0x28;
        ResetLoadingSlime_020dde64((struct Struct_020db3f4_2*)slime);
        PickLoadingSlimeColor_020de0ec((struct Struct_020de0ec*)slime);
    }

    if (indicator->isScreenBlanked_53_ != 0) {
        indicator->displayScreenLayers_58_ = 0x10;
        return;
    }

    int screenLayers = gReadScreenLayersProcs_020f28fc[indicator->isSubScreen_3c_]();
    indicator->isOBJLayerAlreadyShown_64_ = screenLayers & 0x10;
    indicator->displayScreenLayers_58_ = screenLayers | 0x10;
}
