#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "Resource/GameResources.h"
#include "Graphics/Vector.h"
#include "GameState/GameState.h"
#include "Graphics/BGLayer.h"
#include "Graphics/SPRSprite.h"

#define REGION(j,u) (u)

struct Struct_ov005_02153ba4_2 {
    char unknown_0_[REGION(0x4f8,0x4fc)];
    int memberIndex_4fc_;
};

extern "C" void func_020c51a4(int arg0);

struct Struct_02000c9c_91;
struct BGLayer_0204b8d0 {
    char unknown_0_[0x10];
    Struct_02000c9c_91* unknown_10_;
    unsigned short* pScreenData_14_;
    char unknown_18_[5];
    unsigned char screenBlockCount_1d_;
};
struct BGLayer_0204b010;
extern "C" void SetEquipMenuMode_ov005_0215792c(void* equipMenuUI, unsigned char mode);
extern "C" void PlaceEquipMenuSelectionFrame_ov005_021579ec(void* equipMenuUI, unsigned int mode, unsigned char selectionIndex);
extern "C" void SetSelectionFramePosition_ov005_02154d34(void* frame, int x, int y);
extern "C" void SetSelectionFrameSize_ov005_02154d7c(void* frame, int width, int height);
extern "C" Struct_ov005_02153ba4_2* GetEquipMenu_ov017_021a193c(int* equipMenuTask);
struct GameState;
struct PartyMember_02052e14;
extern "C" short* GetEquippedItems_02052e14(PartyMember_02052e14*);

extern const unsigned char data_ov005_0215cbec[];
extern const unsigned char data_ov005_0215cbdc[];

struct Struct_ov005_0215b520 {
    char unknown_0_[0x88];
};

struct ItemTable_0201099c_10;
struct ItemData_0201099c_9;
struct ItemInfoPanel_ov003_02178910 {
    char unknown_0_[0x48];
    ItemTable_0201099c_10* pItemTable_48_;
    ItemData_0201099c_9* pItemData_4c_;
    char unknown_50_[REGION(0x680,0x704)];
    int loadStep_754_;
    char unknown_758_[0x18];
    short shownItemId_770_;
    unsigned short requestedItemId_772_;
    unsigned short flags_774_;
    unsigned char state_776_;
};
struct Struct_ov005_02153ba4 {
    short itemId_0_;
    signed char unknown_2_;
    unsigned char unknown_3_;
    void* unknown_4_;
    Struct_ov005_0215b520* pItemSprite_8_;
    int unknown_c_, unknown_10_, unknown_14_;
    short unknown_18_;
};
extern "C" void RequestItemInfoPanelItem_ov023_021dcba4(void*, short);

struct Struct_ov005_0215b520_2 {
    char unknown_0_[REGION(0xea0,0xea4)];
    BGLayer_0204b8d0 unknown_ea4_;
    char unknown_ec4_[0x1244 - 0xec4];
    ItemInfoPanel_ov003_02178910 unknown_1244_;
    char unknown_19bc_[REGION(0x19ac - 0x1240,0x1a34 - 0x1244) - sizeof(ItemInfoPanel_ov003_02178910)];
    char unknown_1a34_[0x3c];
    Struct_ov005_0215b520 unknown_1a70_[36];
    Struct_ov005_02153ba4 unknown_2d90_[24];
    Struct_ov005_0215b520 unknown_3030_[24];
    Struct_ov005_0215b520 unknown_3cf0_;
    short unknown_3d78_;
    char unknown_3d7a_[0x3db8 - 0x3d7a];
    unsigned char unknown_3db8_;
    char unknown_3db9_;
    unsigned char unknown_3dba_;
    signed char unknown_3dbb_;
    unsigned char unknown_3dbc_;
    char unknown_3dbd_[0x3dcc - 0x3dbd];
    unsigned int unknown_3dcc_;
    char unknown_3dd0_[0x3de2 - 0x3dd0];
    short unknown_3de2_;
    int unknown_3de4_;
    int unknown_3de8_;
    int unknown_3dec_;
};

// USA: func_ov005_0215b520
extern "C" ARM void func_ov005_0215b520(Struct_ov005_0215b520_2* arg0) {
    unsigned char var0 = arg0->unknown_3dba_;
    if (var0 == 0 && arg0->unknown_3dec_ == 0) {
        SetEquipMenuMode_ov005_0215792c(arg0, 1);
        arg0->unknown_3dcc_ |= 0x100;
        void* var1 = (void*)GameState::GetInstance();
        GameResources* var2 = GetGameResources();
        Struct_ov005_02153ba4_2* var3 = GetEquipMenu_ov017_021a193c((int*)var2->unknown_ptr_array_36fc[3]);
        short* var4 = GetEquippedItems_02052e14((PartyMember_02052e14*)GetPartyMemberBaseByIndex_0200ff1c((GameState*)var1, var3->memberIndex_4fc_));
        arg0->unknown_3de8_ += arg0->unknown_3de4_;
        if (arg0->unknown_3de8_ >= 3) {
            arg0->unknown_3de8_ -= 3;
            arg0->unknown_3de2_ += 0x29;
            if (arg0->unknown_3de2_ >= 0x7b) {
                arg0->unknown_3de2_ = 0x7b;
                arg0->unknown_3dec_ = 1;
            }
        }
        if (arg0->unknown_3db8_ == 1) {
            for (int var5 = 0; var5 < 8; var5++) {
                int var6 = 0;
                if (var5 == arg0->unknown_3dbc_) var6 = 1;
                int var7 = var6 * 11;
                int var8 = (var5 * 0x18) << 12;
                Draw::push();
                Draw::translate((arg0->unknown_3de2_ + 0x7f) << 12, var8, -0x200000);
                ((SPRSprite*)(&arg0->unknown_1a70_[var7 + 4]))->DrawTextureScaleTranslate(0, 1);
                Draw::pop(1);
                Draw::push();
                Draw::translate((arg0->unknown_3de2_ + 0x100) << 12, var8, -0x200000);
                Matrix4x3 var9;
                var9 = RotationMatrixY(0x3244);
                func_020c51a4((int)&var9);
                ((SPRSprite*)(&arg0->unknown_1a70_[var7 + 4]))->DrawTextureScaleTranslate(0, 1);
                Draw::pop(1);
                Draw::push();
                Draw::translate((arg0->unknown_3de2_ + 0x70) << 12, var8, -0x200000);
                Draw::scale(0x14000, 0x1000, 0x1000);
                ((SPRSprite*)(&arg0->unknown_1a70_[var7 + 5]))->DrawTextureScaleTranslate(0, 1);
                Draw::pop(1);
                Struct_ov005_0215b520* var10 = &arg0->unknown_1a70_[var7 + 7 + var5];
                if (var4[data_ov005_0215cbec[var5]] > 0) {
                    var10 = &arg0->unknown_1a70_[var7 + 6];
                }
                Draw::push();
                Draw::translate((arg0->unknown_3de2_ + 0x85) << 12, var8, -0x1ff000);
                ((SPRSprite*)(var10))->DrawTextureScaleTranslate(0, 1);
                Draw::pop(1);
            }
        }
        if (arg0->unknown_3dec_ == 1) {
            arg0->unknown_3dba_++;
            arg0->unknown_3de2_ = 0;
            arg0->unknown_3de8_ = 0;
            arg0->unknown_3dec_ = 0;
        }
    } else if (var0 == 1 && arg0->unknown_3dec_ == 0) {
        arg0->unknown_3dcc_ |= 0x100;
        arg0->unknown_3de8_ += arg0->unknown_3de4_;
        if (arg0->unknown_3de8_ >= 3) {
            arg0->unknown_3de8_ -= 3;
            arg0->unknown_3de2_ += 6;
            if (arg0->unknown_3de2_ >= 0x10) {
                arg0->unknown_3de2_ = 0x10;
                arg0->unknown_3dec_ = 1;
            }
        }
        ((BGLayer*)((struct BGLayer_0204b010*)&arg0->unknown_ea4_))->PrepareIndexBuffer((void*)(0));
        ((BGLayer*)(&arg0->unknown_ea4_))->BlitSpriteByIndex(0, 0, 0, 0x20 - arg0->unknown_3de2_, 0, 0x10, 0x16, 0xffff);
        unsigned char var11 = arg0->unknown_3dbc_;
        short var12 = var11 * 2 + 0xf;
        ((BGLayer*)(&arg0->unknown_ea4_))->BlitSpriteByIndex((unsigned char)(var11 + 1), 0, 0, var12 + 0x10 - arg0->unknown_3de2_, 0, 4, 3, 0xffff);
        ((BGLayer*)(&arg0->unknown_ea4_))->CleanIndexBufferCache((const void*)(0));
        if (arg0->unknown_3dec_ == 1) {
            arg0->unknown_3dba_++;
            arg0->unknown_3de2_ = 0;
            arg0->unknown_3de8_ = 0;
        }
    } else if (var0 == 2 && arg0->unknown_3dec_ == 1) {
        SetEquipMenuMode_ov005_0215792c(arg0, 3);
        arg0->unknown_3dcc_ |= 0x100;
        PlaceEquipMenuSelectionFrame_ov005_021579ec(arg0, arg0->unknown_3db8_, arg0->unknown_3dbb_);
        SetSelectionFramePosition_ov005_02154d34(arg0->unknown_1a34_, 0x85000, 0x17000);
        SetSelectionFrameSize_ov005_02154d7c(arg0->unknown_1a34_, 0x76000, 0x16000);
        arg0->unknown_3dcc_ |= 0x800;
    } else if (var0 == 0 && arg0->unknown_3dec_ == 1) {
        arg0->unknown_3dcc_ |= 0x800;
        SetEquipMenuMode_ov005_0215792c(arg0, 1);
        arg0->unknown_3dcc_ |= 0x100;
        arg0->unknown_3de8_ += arg0->unknown_3de4_;
        if (arg0->unknown_3de8_ >= 3) {
            arg0->unknown_3de8_ -= 3;
            arg0->unknown_3de2_ += 6;
            if (arg0->unknown_3de2_ >= 0x10) {
                arg0->unknown_3de2_ = 0x10;
                arg0->unknown_3dec_ = 2;
            }
        }
        ((BGLayer*)((struct BGLayer_0204b010*)&arg0->unknown_ea4_))->PrepareIndexBuffer((void*)(0));
        ((BGLayer*)(&arg0->unknown_ea4_))->BlitSpriteByIndex(0, 0, 0, arg0->unknown_3de2_ + 0x10, 0, 0x10, 0x16, 0xffff);
        unsigned char var13 = arg0->unknown_3dbc_;
        short var14 = var13 * 2 + 0xf;
        ((BGLayer*)(&arg0->unknown_ea4_))->BlitSpriteByIndex((unsigned char)(var13 + 1), 0, 0, var14 + arg0->unknown_3de2_, 0, 4, 3, 0xffff);
        ((BGLayer*)(&arg0->unknown_ea4_))->CleanIndexBufferCache((const void*)(0));
        if (arg0->unknown_3dec_ == 2) {
            arg0->unknown_3dba_++;
            arg0->unknown_3de2_ = 0;
            arg0->unknown_3de8_ = 0;
        }
    } else if (var0 == 1 && arg0->unknown_3dec_ == 2) {
        void* var15 = (void*)GameState::GetInstance();
        GameResources* var16 = GetGameResources();
        Struct_ov005_02153ba4_2* var17 = GetEquipMenu_ov017_021a193c((int*)var16->unknown_ptr_array_36fc[3]);
        short* var18 = GetEquippedItems_02052e14((PartyMember_02052e14*)GetPartyMemberBaseByIndex_0200ff1c((GameState*)var15, var17->memberIndex_4fc_));
        arg0->unknown_3de8_ += arg0->unknown_3de4_;
        if (arg0->unknown_3de8_ >= 3) {
            arg0->unknown_3de8_ -= 3;
            arg0->unknown_3de2_ += 0x29;
            if (arg0->unknown_3de2_ >= 0x7b) {
                arg0->unknown_3de2_ = 0x7b;
                arg0->unknown_3dec_ = 1;
            }
        }
        if (arg0->unknown_3db8_ == 1) {
            for (int var19 = 0; var19 < 8; var19++) {
                int var20 = 0;
                if (var19 == arg0->unknown_3dbc_) var20 = 1;
                int var21 = var20 * 11;
                int var22 = (var19 * 0x18) << 12;
                Draw::push();
                Draw::translate((0xfa - arg0->unknown_3de2_) << 12, var22, -0x200000);
                ((SPRSprite*)(&arg0->unknown_1a70_[var21 + 4]))->DrawTextureScaleTranslate(0, 1);
                Draw::pop(1);
                Draw::push();
                Draw::translate((0x17b - arg0->unknown_3de2_) << 12, var22, -0x200000);
                Matrix4x3 var23;
                var23 = RotationMatrixY(0x3244);
                func_020c51a4((int)&var23);
                ((SPRSprite*)(&arg0->unknown_1a70_[var21 + 4]))->DrawTextureScaleTranslate(0, 1);
                Draw::pop(1);
                Draw::push();
                Draw::translate((0xeb - arg0->unknown_3de2_) << 12, var22, -0x200000);
                Draw::scale(0x14000, 0x1000, 0x1000);
                ((SPRSprite*)(&arg0->unknown_1a70_[var21 + 5]))->DrawTextureScaleTranslate(0, 1);
                Draw::pop(1);
                Struct_ov005_0215b520* var24 = &arg0->unknown_1a70_[var21 + 7 + var19];
                if (var18[data_ov005_0215cbdc[var19]] > 0) {
                    var24 = &arg0->unknown_1a70_[var21 + 6];
                }
                Draw::push();
                Draw::translate((0x100 - arg0->unknown_3de2_) << 12, var22, -0x1ff000);
                ((SPRSprite*)(var24))->DrawTextureScaleTranslate(0, 1);
                Draw::pop(1);
            }
        }
        if (arg0->unknown_3dec_ == 1) {
            arg0->unknown_3dba_ = 0;
            arg0->unknown_3de2_ = 0;
            arg0->unknown_3de8_ = 0;
            arg0->unknown_3dec_ = 0;
            SetEquipMenuMode_ov005_0215792c(arg0, 0);
            arg0->unknown_3dcc_ |= 0x100;
        }
    }

}
