#include "Graphics/Draw.h"
#define LOW_REGION(j, u) (u)
#include <globaldefs.h>

#include <GameState/GameState.h>
#include "Resource/GameResources.h"

struct ItemTable_0201099c_10;
struct PartyMember_02052e14;
struct Struct_ov005_0215acc0_2 { char unknown_0_[LOW_REGION(0x4f8, 0x4fc)]; int memberIndex_4fc_; };
struct Struct_ov005_0215b0a0 {
    char unknown1_0_[0x80];
};
struct Struct_ov005_0215acc0 { char unknown_0_[0xdf4]; ItemTable_0201099c_10* pItemTable_df4_; char unknown_df8_[LOW_REGION(0x2f38, 0x2fc0)]; unsigned char mode_3db8_; char unknown_3db9_[3]; unsigned char categoryIndex_3dbc_; char unknown_3dbd_[0xc7]; Struct_ov005_0215b0a0 equippedNameGlyphCodes_3e84_[8]; unsigned char unknown_4284_[8]; };
extern "C" void* GetMessageWindow_020421a0();
extern "C" short* GetEquippedItems_02052e14(PartyMember_02052e14*);
extern "C" void* FindItemData_020dedd0(ItemTable_0201099c_10*, int);
extern "C" Struct_ov005_0215acc0_2* GetEquipMenu_ov017_021a193c(int*);
extern "C" void func_02045f3c(void*, Struct_ov005_0215b0a0*, int, int, int, int, int, int, int, int);
extern unsigned char data_ov005_0215cbfc[];

// USA: DrawEquipMenuEquippedItemNames_ov005_0215b0a0
extern "C" ARM void DrawEquipMenuEquippedItemNames_ov005_0215b0a0(Struct_ov005_0215acc0* equipMenuUI) {
    void* messageWindow = GetMessageWindow_020421a0();
    GameState* gameState = GameState::GetInstance();
    GameObject* partyMember = GetPartyMemberBaseByIndex_0200ff1c(gameState, GetEquipMenu_ov017_021a193c((int*)GetGameResources()->unknown_ptr_array_36fc[3])->memberIndex_4fc_);
    if (!partyMember) return;
    short* equippedItems = GetEquippedItems_02052e14((PartyMember_02052e14*)partyMember);
    int selectedY = LOW_REGION(29, 28);
    if (equipMenuUI->mode_3db8_ == 0) {
        for (int i = 0; i < 8; i++) {
            int color = FindItemData_020dedd0(equipMenuUI->pItemTable_df4_, equippedItems[data_ov005_0215cbfc[i]]) ? 0x7fff : 0x3def;
            if (i == equipMenuUI->categoryIndex_3dbc_) color = 0xf0a;
            int y = i * 24;
            if (equipMenuUI->unknown_4284_[i]) y -= 5;
            Draw::push();
            Draw::begin(1);
            Draw::translate(0, 0, 0xffc01000);
            func_02045f3c(messageWindow, &equipMenuUI->equippedNameGlyphCodes_3e84_[i], 160, y + 6, color, 10, 0, 0, 0, 9);
            Draw::end();
            Draw::pop(1);
        }
    } else {
        int color = FindItemData_020dedd0(equipMenuUI->pItemTable_df4_, equippedItems[data_ov005_0215cbfc[equipMenuUI->categoryIndex_3dbc_]]) ? 0x7fff : 0x3def;
        if (equipMenuUI->mode_3db8_ == 3) color = 0xf0a;
        if (equipMenuUI->unknown_4284_[equipMenuUI->categoryIndex_3dbc_]) selectedY -= 5;
        Draw::push();
        Draw::begin(1);
        Draw::translate(0, 0, 0xffc01000);
        func_02045f3c(messageWindow, &equipMenuUI->equippedNameGlyphCodes_3e84_[equipMenuUI->categoryIndex_3dbc_], 160, selectedY, color, 10, 0, 0, 0, 9);
        Draw::end();
        Draw::pop(1);
    }
}
