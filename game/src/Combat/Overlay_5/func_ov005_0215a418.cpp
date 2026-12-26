#include "Graphics/Draw.h"

#include <globaldefs.h>
#include <GameState/GameState.h>
#include <Graphics/Vector.h>
#include "Resource/GameResources.h"
#include "Graphics/SPRSprite.h"

#define LOW_REGION(j, u) (u)

extern "C" void func_020c51a4(int arg0);

extern "C" char* GetEquipMenu_ov017_021a193c(int*);
struct PartyMember_02052e14;
extern "C" short* GetEquippedItems_02052e14(PartyMember_02052e14*);

extern const unsigned char data_ov005_0215cc1c[];

struct Struct_ov005_0215a418_2 { char unknown_0_[0x88]; };

struct Struct_ov005_0215a418_3 {
    char unknown_0_[0x1000];
    Struct_ov005_0215a418_2 unknown_1000_[1];
};

struct Struct_ov005_0215a418 {
    char unknown_0_[LOW_REGION(0x19e8, 0x1a70)];
    Struct_ov005_0215a418_2 unknown_1a70_[(LOW_REGION(0x3d30, 0x3db8) - LOW_REGION(0x19e8, 0x1a70)) / 0x88];
    char unknown_3d80_[LOW_REGION(0x3d30, 0x3db8) - LOW_REGION(0x19e8, 0x1a70) - ((LOW_REGION(0x3d30, 0x3db8) - LOW_REGION(0x19e8, 0x1a70)) / 0x88) * 0x88];
    unsigned char mode_3db8_;
    char unknown_3db9_[3];
    unsigned char categoryIndex_3dbc_;
};

// USA: func_ov005_0215a418
extern "C" ARM void func_ov005_0215a418(Struct_ov005_0215a418* arg0) {
    GameState* var0 = GameState::GetInstance();
    GameResources* var1 = GetGameResources();
    char* var2 = GetEquipMenu_ov017_021a193c((int*)var1->unknown_ptr_array_36fc[3]);
    short* var3 = GetEquippedItems_02052e14((PartyMember_02052e14*)(GetPartyMemberBaseByIndex_0200ff1c(var0,*(int*)(var2 + LOW_REGION(0x4f8, 0x4fc)))));
    if (arg0->mode_3db8_ != 0) return;

    for (int var4 = 0; var4 < 8; var4++) {
        int var5 = 0;
        if (var4 == arg0->categoryIndex_3dbc_) var5 = 1;
        int var6 = var5 * 11;
        int var7 = (var4 * 0x18) << 12;
        Draw::push();
        int var8 = (var6 + 4) * 0x88;
        Struct_ov005_0215a418_2* var9 = ((Struct_ov005_0215a418_3*)((char*)arg0 + LOW_REGION(0x9e8, 0xa70)))->unknown_1000_;
        Draw::translate(0x7f000, var7, -0x200000);
        ((SPRSprite*)((Struct_ov005_0215a418_2*)((char*)var9 + var8)))->DrawTextureScaleTranslate(0, 1);
        Draw::pop(1);
        Draw::push();
        Draw::translate(0x100000, var7, -0x200000);
        Matrix4x3 var10 = RotationMatrixY(0x3244);
        func_020c51a4((int)&var10);
        ((SPRSprite*)((Struct_ov005_0215a418_2*)((char*)var9 + var8)))->DrawTextureScaleTranslate(0, 1);
        Draw::pop(1);
        Draw::push();
        Draw::translate(0x70000, var7, -0x200000);
        Draw::scale(0x14000, 0x1000, 0x1000);
        ((SPRSprite*)(&arg0->unknown_1a70_[var6 + 5]))->DrawTextureScaleTranslate(0, 1);
        Draw::pop(1);
        Struct_ov005_0215a418_2* var11 = &arg0->unknown_1a70_[var6 + 7 + var4];
        if (var3[data_ov005_0215cc1c[var4]] > 0) {
            var11 = &arg0->unknown_1a70_[var6 + 6];
        }
        Draw::push();
        Draw::translate(0x85000, var7, -0x1ff000);
        ((SPRSprite*)(var11))->DrawTextureScaleTranslate(0, 1);
        Draw::pop(1);
    }
}
