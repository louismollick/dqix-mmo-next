#include "Graphics/Draw.h"
#define R(j,u) (u)
#include <globaldefs.h>
#include <Resource/GameResources.h>

struct ItemTable_0201099c_10;
struct Struct_0201099c_23 { short unknown_0_[3]; };
struct Struct_0201730c_4 { short unknown_0_; signed char unknown_2_; char unknown_3_[9]; int x_c_; int unknown_10_; char unknown_14_[8]; };
struct Struct_ov005_0215acc0 { char unknown_0_[0xdf4]; ItemTable_0201099c_10* pItemTable_df4_; char unknown_df8_[R(0x1f10,0x1f98)]; Struct_0201730c_4 itemSlots_2d90_[24]; char unknown_3030_[0xddc]; Struct_0201099c_23 digitGlyphs_3e0c_[20]; };
struct Struct_ov005_0215acc0_2 { char unknown_0_[R(0x4f8,0x4fc)]; int memberIndex_4fc_; };
extern "C" void* GetMessageWindow_020421a0();
extern "C" void* FindItemData_020dedd0(ItemTable_0201099c_10*, int);
extern "C" Struct_ov005_0215acc0_2* GetEquipMenu_ov017_021a193c(int*);
extern "C" int GetEquipRestrictions_020dd4c4(signed char, void*);
extern "C" void func_02045f3c(void*, Struct_0201099c_23*, int, int, int, int, int, int, int, int);

// USA: DrawEquipMenuItemCounts_ov005_0215acc0
extern "C" ARM void DrawEquipMenuItemCounts_ov005_0215acc0(Struct_ov005_0215acc0* equipMenuUI) {
    void* messageWindow = GetMessageWindow_020421a0();
    int y;
    int x;
    for (int i = 8; i < 24; i++) {
        Struct_0201730c_4* cell = &equipMenuUI->itemSlots_2d90_[i];
        int itemId = cell->unknown_0_;
        if (itemId >= 0) {
            int count = cell->unknown_2_;
            x = cell->x_c_ >> 12;
            y = cell->unknown_10_ >> 12;
            int tens = cell->unknown_2_ / 10;
            int ones = count % 10;
            int color = 0x7fff;
            if (cell->unknown_0_ > 0) {
                void* itemData = FindItemData_020dedd0(equipMenuUI->pItemTable_df4_, (short)itemId);
                if (itemData && GetEquipRestrictions_020dd4c4((signed char)GetEquipMenu_ov017_021a193c((int*)GetGameResources()->unknown_ptr_array_36fc[3])->memberIndex_4fc_, itemData)) color = 0x1ce7;
            }
            Draw::push();
            Draw::begin(1);
            Draw::translate(0, 0, 0xffc01000);
            if (tens) func_02045f3c(messageWindow, &equipMenuUI->digitGlyphs_3e0c_[tens + 10], x + 11, y + 12, color, 8, 0, 0, 0, 17);
            func_02045f3c(messageWindow, &equipMenuUI->digitGlyphs_3e0c_[ones + 10], x + 17, y + 12, color, 8, 0, 0, 0, 17);
            Draw::end();
            Draw::pop(1);
        }
    }
}
