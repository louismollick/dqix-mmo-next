#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "GameState/Field3b0.h"
#include "GameState/GameState.h"
#include "Graphics/SPRSprite.h"

extern "C" void* func_020d6c00(void);
extern "C" int func_02046708(struct GlobalFlags_02012de8* globalFlags, unsigned int mask);

struct Struct_02015ef4 { int unknown_0_; int unknown_4_; int unknown_8_; };
extern "C" ARM int func_0202ec84(void* camera, struct Struct_02015ef4* worldPosition, int* outX, int* outY);

struct SPRSprite_02015ef4_2;

struct Struct_0205337c {
    unsigned char unknown_0_[0x1c];
    int unknown_1c_;
    int unknown_20_;
    int unknown_24_;
};

struct Struct_02000c9c_22 {
    signed char unknown_0_[5];
    signed char unknown_5_;
    signed char* inline_0205337c() { return unknown_0_; }
    int inline_0205337c_2() const { return unknown_5_; }
};

enum { Enum_0205337c_376 = 0x178, Enum_0205337c_400 = 0x190 };

struct Struct_0205337c_2 {
    unsigned char unknown_0_[0x44];
    struct Struct_02015ef4 unknown_44_;
    unsigned char unknown_50_[Enum_0205337c_376 - 0x50];
    struct Struct_02000c9c_22 unknown_178_;
    unsigned char unknown_17e_[Enum_0205337c_400 - Enum_0205337c_376 - 6];
    struct Struct_0205337c* unknown_190_;
};

// USA: func_0205337c
extern "C" ARM void func_0205337c(struct Struct_0205337c_2* arg0) {
    if (func_02046708((struct GlobalFlags_02012de8*)func_020d6c00(), 2)) return;
    if (arg0->unknown_190_ == NULL) return;

    void* var0 = func_020100bc(GameState::GetInstance());
    Draw::push();

    struct Struct_02015ef4 var1 = arg0->unknown_44_;
    var1.unknown_4_ += 0x1b33;

    int var2, var3;
    func_0202ec84(var0, &var1, &var2, &var3);
    var2 -= 0xc;
    var3 -= 0xc;

    int var4 = arg0->unknown_178_.inline_0205337c_2();
    signed char* var5 = arg0->unknown_178_.inline_0205337c();
    int var6 = var5[var4];
    if (!(var6 != 0xc && var6 != 0xd && var6 != 0xe)) {
        var2 -= 0xc;
        var3 -= 6;
    } else if (var6 == 0x1e) {
        var3 += 4;
        var2 += 4;
    }

    int var7 = var2;
    int var8 = var3;
    struct Struct_0205337c* var9 = arg0->unknown_190_;
    var9->unknown_1c_ = var7 << 12;
    var9->unknown_20_ = var8 << 12;
    var9->unknown_24_ = -0xa000;

    ((SPRSprite*)((struct SPRSprite_02015ef4_2*)arg0->unknown_190_))->DrawAnimatedNoRotation(1);
    Draw::pop(1);
}
