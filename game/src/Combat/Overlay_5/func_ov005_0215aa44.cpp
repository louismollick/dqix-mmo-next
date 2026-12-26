#include "Graphics/Draw.h"
#define LOW_REGION(j, u) (u)
#include <globaldefs.h>

struct MessageWindow_02021b84;

struct Struct_ov005_02153954
{
    char unknown_0_[LOW_REGION(0x3d34, 0x3dbc)];
    unsigned char unknown_3dbc_;
    signed char unknown_3dbd_;
    char unknown_3dbe_[LOW_REGION(0x3d6c, 0x3df4) - LOW_REGION(0x3d36, 0x3dbe)];
    unsigned char unknown_3df4_[8];
    unsigned char unknown_3dfc_[8];
    char unknown_3e04_[LOW_REGION(0x3d84, 0x3e0c) - LOW_REGION(0x3d7c, 0x3e04)];
    unsigned short digitGlyphs_3e0c_[20][3];
};

extern "C" MessageWindow_02021b84* GetMessageWindow_020421a0();
extern "C" void func_02045f3c(MessageWindow_02021b84* arg0, unsigned short* arg1, int arg2, int arg3, int arg4, int, int, int, int, int);

// USA: func_ov005_0215aa44
extern "C" ARM void func_ov005_0215aa44(Struct_ov005_02153954* arg0)
{
    MessageWindow_02021b84* var0 = GetMessageWindow_020421a0();
    int var1 = arg0->unknown_3dbd_ + 1;
    int var2 = arg0->unknown_3df4_[arg0->unknown_3dbc_];
    Draw::push();
    Draw::begin(1);
    Draw::translate(0, 0, -0x3ff000);
    int var3 = var2 / 10;
    if (var3 != 0)
    {
        func_02045f3c(var0, arg0->digitGlyphs_3e0c_[var3], 0xc8, 0x9e, 0x7fff, 8, 0, 0, 0, 0x11);
        func_02045f3c(var0, arg0->digitGlyphs_3e0c_[var2 % 10], 0xd0, 0x9e, 0x7fff, 8, 0, 0, 0, 0x11);
    }
    else
    {
        func_02045f3c(var0, arg0->digitGlyphs_3e0c_[var2], 0xcc, 0x9e, 0x7fff, 8, 0, 0, 0, 0x11);
    }
    var3 = var1 / 10;
    if (var3 != 0)
    {
        func_02045f3c(var0, arg0->digitGlyphs_3e0c_[var3], 0xa8, 0x9e, 0x7fff, 8, 0, 0, 0, 0x11);
        func_02045f3c(var0, arg0->digitGlyphs_3e0c_[var1 % 10], 0xb0, 0x9e, 0x7fff, 8, 0, 0, 0, 0x11);
    }
    else
    {
        func_02045f3c(var0, arg0->digitGlyphs_3e0c_[var1], 0xac, 0x9e, 0x7fff, 8, 0, 0, 0, 0x11);
    }
    Draw::end();
    Draw::pop(1);
}
