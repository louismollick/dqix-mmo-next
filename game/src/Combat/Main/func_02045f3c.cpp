#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "Resource/MessageGlyphSlot.h"

extern "C" int GetFontKerning_020425e4(int previousGlyphIndex, int glyphIndex, int font);
extern "C" void func_020654b8(void* arg0, void* arg1, Struct_0204166c* arg2, short arg3, short arg4, int arg5);
extern "C" void DrawGlyphQuad_020417b0(Struct_0204166c* glyphSlot, int textColor, void* textBounds, int textAlpha);

extern const int gFontDefaultWidths_020e7a94[];

struct Struct_02045f3c {
    char unknown_0_[0x34];
    void* unknown_34_;
    char unknown_38_[0x980];
    Struct_0204166c unknown_9b8_[0x80];
    char unknown_17b8_[0x1f8];
    unsigned char unknown_19b0_;
};

// USA: func_02045f3c
extern "C" ARM void func_02045f3c(Struct_02045f3c* arg0, unsigned short* arg1, int arg2, int arg3, unsigned short arg4,
                                  int arg5, int arg6, unsigned char arg7, unsigned char arg8, int arg9) {
    if (arg1 == NULL || arg0->unknown_19b0_ == 0 || arg1[0] == 0xffff) {
        return;
    }
    int var0 = 1;
    unsigned short var1 = arg1[0];
    for (int var2 = 1; var2 < 10; var2++) {
        if (var1 != arg1[var2]) {
            var0 = 0;
            break;
        }
    }
    if (var0) {
        return;
    }
    Struct_0204166c* var3;
    int var4;
    int var5;
    unsigned short var6;
    Draw::push();
    int var7 = gFontDefaultWidths_020e7a94[arg8] & 0xff;
    var4 = 0;
    unsigned char var8 = 0xff;
    var6 = arg1[0];
    var5 = arg2;
    while (var6 != 0xff01) {
        var6 = arg1[var4];
        var4++;
        if ((var6 & 0xff00) == 0xff00) {
            if (var6 == 0xff18) {
                var5 = arg2;
                arg3 += arg9;
                var8 = 0xff;
                continue;
            }
            if (var6 == 0xff19) {
                var5 += var7 + 1;
                var8 = 0xff;
                continue;
            }
            break;
        }
        if (var6 >= 0x80) {
            break;
        }
        var3 = &arg0->unknown_9b8_[var6];
        if (var3->bitmapIndex_8_ < 0) {
            break;
        }
        unsigned char var9 = var3->unknown_17_;
        var5 += GetFontKerning_020425e4(var8, var9, arg8);
        var8 = var9;
        var3->x_c_ = var5;
        var3->y_10_ = arg3;
        var3->z_14_ = 0;
        if (arg7) {
            int var10 = 15;
            if (arg4 != 0x7fff) {
                var10 = 5;
            }
            func_020654b8(arg0, arg0->unknown_34_, var3, var5, arg3, var10);
        } else {
            DrawGlyphQuad_020417b0(var3, arg4, 0, 31);
        }
        if (var3->unknown2_18_) {
            var5 += var3->unknown2_18_->width_4_ + 1;
        }
    }
    Draw::pop(1);
}
