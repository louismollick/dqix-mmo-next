#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "Resource/GameResources.h"
#include "Graphics/SPRSprite.h"

#define REGION(j,u) (u)

struct Struct_ov005_02153ba4_2 {
    char unknown_0_[REGION(0x4f8,0x4fc)];
    int memberIndex_4fc_;
};

extern "C" long labs(long);
struct Struct_ov005_02156ecc;
struct Struct_ov005_02156ecc_2;
extern "C" void func_ov005_02157174(Struct_ov005_02156ecc*, Struct_ov005_02156ecc_2*);
struct SPRSprite_02015ef4_2;
struct ItemTable_0201099c_10;
extern "C" void* FindItemData_020dedd0(ItemTable_0201099c_10*, int);
extern "C" Struct_ov005_02153ba4_2* GetEquipMenu_ov017_021a193c(int* equipMenuTask);
extern "C" int GetEquipRestrictions_020dd4c4(char memberIndex, void* item);
extern "C" void SetSelectionFrameTargetPosition_ov005_02154d18(void* frame, int x, int y);
extern "C" void SetSelectionFramePosition_ov005_02154d34(void* frame, int x, int y);
extern "C" void SetSelectionFrameTargetSize_ov005_02154d50(void* frame, int width, int height);
extern "C" void SetSelectionFrameSize_ov005_02154d7c(void* frame, int width, int height);

struct Struct_ov005_02159c88 { int unknown_0_; int unknown_4_; int unknown_8_; };

struct Struct_ov005_02159c88_2 {
    char unknown_0_[0x1c];
    Struct_ov005_02159c88 position_1c_;
    char unknown_28_[0x80 - 0x28];
    short unknown_80_;
    short unknown_82_;
    char unknown_84_[4];
};

struct Struct_ov005_02159c88_3 {
    short unknown_0_;
    char unknown_2_[6];
    Struct_ov005_02159c88_2* unknown_8_;
    int unknown_c_;
    int unknown_10_;
    int unknown_14_[2];
};

struct Struct_ov005_02159c88_4 {
    char unknown_0_[0xdf4];
    void* unknown_df4_;
    char unknown_df8_[REGION(0x19ac,0x1a34) - 0xdf8];
    char unknown_1a34_;
    char unknown_1a35_[0x2c80 - 0x1a35];
    char unknown_2c80_[0x80];
    short unknown_2d00_;
    char unknown_2d02_[0x2d08 - 0x2d02];
    char unknown_2d08_[0x80];
    short unknown_2d88_;
    char unknown_2d8a_[0x2d90 - 0x2d8a];
    Struct_ov005_02159c88_3 itemSlots_2d90_[0x18];
    Struct_ov005_02159c88_2 unknown_3030_[24];
    Struct_ov005_02159c88_2 unknown_3cf0_;
    short unknown_3d78_;
    char unknown_3d7a_[0x3da8 - 0x3d7a];
    unsigned char unknown_3da8_;
    unsigned char unknown_3da9_;
    char unknown_3daa_[1];
    unsigned char unknown_3dab_;
    char unknown_3dac_[0x3db8 - 0x3dac];
    unsigned char mode_3db8_;
    char unknown_3db9_[2];
    signed char selectionIndex_3dbb_;
    unsigned char categoryIndex_3dbc_;
};

// USA: func_ov005_02159c88
extern "C" ARM void func_ov005_02159c88(Struct_ov005_02159c88_4* arg0) {
    for (int var0 = 0; var0 < 0x1f; var0++) {
        for (int var1 = 0; var1 < 0x18; var1++) {
            Struct_ov005_02159c88_3* var2 = &arg0->itemSlots_2d90_[var1];
            int var3, var4, var5, var6, var7, var8;
            Struct_ov005_02159c88_2* var9;
            var9 = var2->unknown_8_;
            if (var1 != arg0->unknown_3d78_ && var2->unknown_0_ >= 0) {
                var5 = var9->position_1c_.unknown_0_;
                var3 = var2->unknown_c_;
                var4 = var2->unknown_10_;
                var6 = var9->position_1c_.unknown_4_;
                var7 = var3 - var5;
                var8 = var4 - var6;
                if (var7 != 0 || var8 != 0) {
                    Struct_ov005_02159c88 var10;
                    var10.unknown_0_ = (int)((float)var5 + 0.01f * (float)var7);
                    var10.unknown_4_ = (int)((float)var6 + 0.01f * (float)var8);
                    var10.unknown_8_ = 0;
                    if (labs(var3 - var10.unknown_0_) < 0x800 && labs(var4 - var10.unknown_4_) < 0x800) {
                        var10.unknown_0_ = var3;
                        var10.unknown_4_ = var4;
                        var10.unknown_8_ = 0;
                    }
                    func_ov005_02157174((Struct_ov005_02156ecc*)var9, (Struct_ov005_02156ecc_2*)&var10);
                }
            }
        }
    }
    for (int var11 = 0; var11 < 24; var11++) {
        if (arg0->unknown_3030_[var11].unknown_82_ < 0x1f)
            arg0->unknown_3030_[var11].unknown_82_++;
    }
    if (arg0->unknown_3d78_ >= 0 && arg0->unknown_3cf0_.unknown_82_ < 0x1f)
        arg0->unknown_3cf0_.unknown_82_ = arg0->unknown_3cf0_.unknown_82_ + 1;
    if (arg0->mode_3db8_ == 0) {
        for (int var12 = 0; var12 < 8; var12++) {
            Struct_ov005_02159c88_3* var13 = &arg0->itemSlots_2d90_[var12];
            if (var12 != arg0->unknown_3d78_ && var13->unknown_0_ >= 0) {
                Struct_ov005_02159c88_2* var14 = var13->unknown_8_;
                Struct_ov005_02159c88 var15 = var14->position_1c_;
                var15.unknown_4_ = (var12 * 0x18) << 12;
                func_ov005_02157174((Struct_ov005_02156ecc*)var14, (Struct_ov005_02156ecc_2*)&var15);
                Draw::push();
                ((SPRSprite*)((SPRSprite_02015ef4_2*)var14))->DrawAnimatedNoRotation(1);
                Draw::pop(1);
                if (arg0->unknown_3da8_ == 0 && arg0->unknown_3da9_ == 0) {
                    int var16 = var15.unknown_0_ + REGION(0x11000,0x8000);
                    int var17 = var15.unknown_4_ + REGION(0x10000,0x8000);
                    int var18 = var15.unknown_8_ + 0x1000;
                    Draw::push();
                    Draw::translate(var16, var17, var18);
                    arg0->unknown_2d88_ = 0xf0a;
                    ((SPRSprite*)(arg0->unknown_2d08_))->DrawTextureScaleTranslate(0, 1);
                    Draw::pop(1);
                }
            }
        }
    } else {
        for (int var19 = 0; var19 < 0x18; var19++) {
            Struct_ov005_02159c88_3* var20 = &arg0->itemSlots_2d90_[var19];
            int var21 = arg0->selectionIndex_3dbb_;
            if (var19 == var21 && var21 >= 8 && var21 < 0x18) {
                int var22 = var20->unknown_c_;
                int var23 = var20->unknown_10_;
                Struct_ov005_02159c88 var24 = var20->unknown_8_->position_1c_;
                Draw::push();
                Draw::translate(var22, var23, var24.unknown_8_ - 0x1000);
                arg0->unknown_2d00_ = 0x25f;
                ((SPRSprite*)((SPRSprite_02015ef4_2*)arg0->unknown_2c80_))->DrawAnimatedNoRotation(1);
                Draw::pop(1);
            }
            int var25 = var20->unknown_0_;
            if (var25 >= 0) {
                void* var26 = FindItemData_020dedd0((ItemTable_0201099c_10*)arg0->unknown_df4_, (short)var25);
                if (var26 != 0) {
                    Struct_ov005_02159c88_2* var27 = var20->unknown_8_;
                    GameResources* var28 = GetGameResources();
                    Struct_ov005_02153ba4_2* var29 = GetEquipMenu_ov017_021a193c((int*)var28->unknown_ptr_array_36fc[3]);
                    if (GetEquipRestrictions_020dd4c4(var29->memberIndex_4fc_, var26) != 0) {
                        int var30 = var20->unknown_c_;
                        int var31 = var20->unknown_10_;
                        Struct_ov005_02159c88 var32 = var27->position_1c_;
                        if (var19 >= 8 && var19 < 0x18) {
                            Draw::push();
                            Draw::translate(var30, var31, var32.unknown_8_ - 0x1000);
                            arg0->unknown_2d00_ = 0x1ce7;
                            ((SPRSprite*)((SPRSprite_02015ef4_2*)arg0->unknown_2c80_))->DrawAnimatedNoRotation(1);
                            Draw::pop(1);
                        }
                        var27->unknown_80_ = 0x3def;
                    } else {
                        var27->unknown_80_ = 0x7fff;
                    }
                }
                if (var19 != arg0->unknown_3d78_) {
                    Struct_ov005_02159c88_2* var33 = var20->unknown_8_;
                    if (var19 == arg0->categoryIndex_3dbc_ || var19 >= 8) {
                        Draw::push();
                        ((SPRSprite*)((SPRSprite_02015ef4_2*)var33))->DrawAnimatedNoRotation(1);
                        Draw::pop(1);
                        if (var19 < 8) {
                            if (arg0->unknown_3da8_ == 0 && arg0->unknown_3da9_ == 0) {
                                Struct_ov005_02159c88 var34 = var33->position_1c_;
                                Draw::push();
                                Draw::translate(var34.unknown_0_ + REGION(0x11000,0x8000), var34.unknown_4_ + REGION(0x10000,0x8000), var34.unknown_8_ + 0x1000);
                                arg0->unknown_2d88_ = 0xf0a;
                                ((SPRSprite*)(arg0->unknown_2d08_))->DrawTextureScaleTranslate(0, 1);
                                Draw::pop(1);
                            }
                        }
                    }
                }
            }
        }
    }
    if (arg0->unknown_3d78_ >= 0 && arg0->unknown_3dab_ == 0) {
        Draw::push();
        ((SPRSprite*)((SPRSprite_02015ef4_2*)&arg0->unknown_3cf0_))->DrawAnimatedNoRotation(1);
        Draw::pop(1);
        Struct_ov005_02159c88 var35 = arg0->unknown_3cf0_.position_1c_;
        SetSelectionFrameTargetPosition_ov005_02154d18(&arg0->unknown_1a34_, var35.unknown_0_, var35.unknown_4_);
        SetSelectionFramePosition_ov005_02154d34(&arg0->unknown_1a34_, var35.unknown_0_, var35.unknown_4_);
        SetSelectionFrameTargetSize_ov005_02154d50(&arg0->unknown_1a34_, 0x18000, 0x18000);
        SetSelectionFrameSize_ov005_02154d7c(&arg0->unknown_1a34_, 0x18000, 0x18000);
        if (arg0->unknown_3d78_ < 8 && arg0->unknown_3dab_ == 0) {
            Struct_ov005_02159c88 var36 = arg0->unknown_3cf0_.position_1c_;
            Draw::push();
            Draw::translate(var36.unknown_0_ + REGION(0x11000,0x8000), var36.unknown_4_ + REGION(0x10000,0x8000), var36.unknown_8_ + 0x1000);
            arg0->unknown_2d88_ = 0xf0a;
            ((SPRSprite*)(arg0->unknown_2d08_))->DrawTextureScaleTranslate(0, 1);
            Draw::pop(1);
        }
    }
}
