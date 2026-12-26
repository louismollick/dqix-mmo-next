#include <globaldefs.h>
#include <NitroSDK/Cache.h>
#include <std_library_functions.h>
#include "Graphics/BGLayer.h"

struct Struct_02050100 {
    char unknown_0_[0x1c];
    unsigned char unknown_1c_0_ : 4;
    unsigned char unknown_1c_4_ : 4;
};
struct Struct_02050100_2 {
    int unknown_0_;
    Struct_02050100* pBGLayer_4_;
    char* pCharacterData_8_;
    char unknown_c_[0xa0 - 0xc];
    int characterDataOffset_a0_;
    int characterDataSize_a4_;
    short unknown_a8_, height_aa_;
    char unknown_ac_[0xc5 - 0xac];
    unsigned char flags_c5_;
    char unknown_c6_[0xd8 - 0xc6];
    unsigned char unknown_d8_0_ : 1;
    unsigned char unknown_d8_1_ : 1;
    unsigned char unknown_d8_2_ : 6;
    unsigned char unknown_d9_;
    unsigned char unknown_da_;
};
struct Struct_02050100_3 { int unknown_0_; signed char unknown_4_; };
extern "C" Struct_02050100_3* FindFontGlyph_0204254c(int, int);
extern char gPageNumberSeparatorText_020e7bda[];
extern "C" char* GetTextWindowCharacterBase_02050064(Struct_02050100_2*);
extern "C" void func_0204f41c(Struct_02050100_2*, short, short, char*, int, int, short*, short*, int);
extern "C" void FillTextWindowRect_0204f914(Struct_02050100_2*, int, short, short, short, short);
extern "C" void func_0204f7e8(Struct_02050100_2*, short, short, int, unsigned char, unsigned char, short*, short*, unsigned char, unsigned char, unsigned char, unsigned char);
typedef void (*Type_02050100)(void*, int, unsigned int);

// USA: func_02050100
extern "C" ARM void func_02050100(Struct_02050100_2* arg0, int arg1) {
    if (!arg0->unknown_d8_0_) return;
    if (!arg0->unknown_d8_1_ && arg1) return;
    if (!arg0->pBGLayer_4_ || !arg0->pCharacterData_8_) return;
    int var1 = arg0->pBGLayer_4_->unknown_1c_0_;
    int var2 = arg0->pBGLayer_4_->unknown_1c_4_;
    if (arg1) {
        char* var3 = GetTextWindowCharacterBase_02050064(arg0);
        if (!var3) return;
        // A page-number refresh reuses the visible window, including its glyphs.
        memcpy(arg0->pCharacterData_8_, var3 + arg0->characterDataOffset_a0_, arg0->characterDataSize_a4_);
    }
    short var13 = (short)((short)(arg0->height_aa_ << 3) - 13);
    short var14 = (short)((short)(arg0->unknown_a8_ << 3) / 2);
    if (arg0->flags_c5_ & 0x10) var13 -= 3;
    short var15 = 0, var16 = 0;
    short var17;
    int var18;
    int var19;
    signed char var20 = (signed char)arg0->unknown_da_;
    int var21 = 2;
    while (var20 != 0) { var20 = (signed char)(var20 + 1) / 10; }
    if (var20 > 2) var21 = var20;
    var18 = 1;
    if (arg0->flags_c5_ & 4) var18 = 0;
    var19 = 0;
    Struct_02050100_3* var22 = FindFontGlyph_0204254c((int)gPageNumberSeparatorText_020e7bda, var19);
    if (var22) var19 = var22->unknown_4_;
    short var23 = var14 - (var19 >> 1);
    func_0204f41c(arg0, var23, var13, gPageNumberSeparatorText_020e7bda, 8, 15, &var15, &var16, 0);
    var17 = var14 - var19;
    int var24 = var13 + 9;
    FillTextWindowRect_0204f914(arg0, var18, var17 - 14, var13, var17, var24);
    unsigned char var25 = var21;
    func_0204f7e8(arg0, var17, var13, arg0->unknown_d9_ + 1, 8, 15, &var15, &var16, 1, var25, 0, 0);
    short var26 = var14 + var19;
    FillTextWindowRect_0204f914(arg0, var18, var26, var13, var26 + 14, var24);
    func_0204f7e8(arg0, var26 + 1, var13, arg0->unknown_da_, 8, 15, &var15, &var16, 0, var25, 0, 0);
    if (arg1) {
        Type_02050100 var27 = ((Type_02050100)GetCharVRAMLoadProc(var1, var2));
        CleanInvalidateCacheRange((const void*)(arg0->pCharacterData_8_), arg0->characterDataSize_a4_);
        var27(arg0->pCharacterData_8_, arg0->characterDataOffset_a0_, arg0->characterDataSize_a4_);
    }
    arg0->unknown_d8_1_ = 0;
}
