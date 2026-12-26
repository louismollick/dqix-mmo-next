#include "host.h"
#include <globaldefs.h>
#include "NitroSDK/Cache.h"

enum { Enum_020947f0_836 = 0x344, Enum_020947f0_968 = 0x3c8 };

struct Struct_020947f0 {
    char unknown_0_[Enum_020947f0_836];
    float pulseAngle_344_;
    char unknown_348_[Enum_020947f0_968 - Enum_020947f0_836 - 4];
    unsigned char unknown_3c8_0_ : 7;
    unsigned char isSubScreen_3c8_7_ : 1;
};
struct Struct_02094654_2 { unsigned int unknown_0_; unsigned short unknown_4_; };
extern "C" double ComputeSine_02009424(double);
extern "C" void LoadToMainObjStandardPalette(const void*, unsigned int, unsigned int);
extern "C" void LoadToSubObjStandardPalette(const void*, unsigned int, unsigned int);
extern "C" int GetOBJCharBoundaryShift_0209378c(int);
extern "C" unsigned int GetOBJVRAMSize_020937f0(int);
extern "C" Struct_02094654_2* func_02093704(int);
extern "C" void func_020946f8(Struct_02094654_2*, int, int, int, int, int, int, int, int, int, int, int);

// USA: DrawNoticeText_020947f0
extern "C" ARM void DrawNoticeText_020947f0(Struct_020947f0* noticeQueue) {
    float brightness = (float)ComputeSine_02009424((double)noticeQueue->pulseAngle_344_);
    brightness += 1.0f;
    brightness *= 0.5f;
    short grayLevel = (short)(31.0f * brightness);
    if (grayLevel < 0) grayLevel = 0;
    if (grayLevel > 31) grayLevel = 31;
    unsigned short color = grayLevel | (grayLevel << 5) | (grayLevel << 10);
    host_window_tint(&color, color);
    CleanInvalidateCacheRange((const void*)(&color), 2);
    if (noticeQueue->isSubScreen_3c8_7_ == 0) LoadToMainObjStandardPalette(&color, 0x1fe, 2);
    else LoadToSubObjStandardPalette(&color, 0x1fe, 2);
    int charBoundaryShift = GetOBJCharBoundaryShift_0209378c(noticeQueue->isSubScreen_3c8_7_);
    unsigned int objVRAMSize = GetOBJVRAMSize_020937f0(noticeQueue->isSubScreen_3c8_7_);
    if (objVRAMSize) {
        unsigned int tileIndex = (objVRAMSize - 0x800) >> charBoundaryShift;
        int tilesPerSprite = 0x100 >> charBoundaryShift;
        Struct_02094654_2* oamEntries = func_02093704(noticeQueue->isSubScreen_3c8_7_);
        int spriteX = 0;
        for (unsigned char i = 0; i < 8; ++i) {
            func_020946f8(oamEntries + (i + 5), spriteX, 0, 0, 0, 0, 0, 0x80004000, 0, tileIndex, 15, 0);
            tileIndex += tilesPerSprite;
            spriteX += 32;
        }
    }
}
