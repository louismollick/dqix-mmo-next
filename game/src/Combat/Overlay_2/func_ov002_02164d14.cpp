#include "host.h"
#include "GameState/GameState.h"
#include "NitroSDK/Cache.h"
#include "NitroSDK/LoadToVRAM.h"
#include <globaldefs.h>
#include "Input/Input.h"



struct TextWindowManager_0205de24_2;
struct Struct_0205c570;
struct TextWindowManager_0205def8;
struct TextWindowManager_0205da38;
struct SoundEffectManager_02108760;
struct PartyMember_0205faf4_11;
extern "C" void SetNextTextWindowBGLayer_0205de24(struct TextWindowManager_0205de24_2 *windowManager, unsigned char isSubScreen,
                                                                        unsigned char bgIndex);
extern "C" int GetCursorIndex_0205d794(struct Struct_0205c570 *windowManager);
extern "C" void SetTextWindowVisible_0205def8(struct TextWindowManager_0205def8 *windowManager, int isVisible, int windowId);
extern "C" void GetExistingPartyOrder_020dc4d0(signed char *outPartyOrder, signed char *outCount);
extern "C" GameObject *GetPartyMemberBaseByIndex_0200ff1c(GameState *gameState, int index);
extern "C" int IsNPCCompanion_02061bd8(struct PartyMember_0205faf4_11 *partyMember);
extern "C" int IsEntryTouchedAgain_0205da38(struct TextWindowManager_0205da38* windowManager, int arg1);
extern "C" void PlaySoundEffect_0205eaa0(struct SoundEffectManager_02108760 *manager, int soundEffectIndex, int handle);
extern "C" int func_020d6c00(void);
extern "C" void SetGlobalFlags_020466e4(unsigned int *globalFlags, unsigned int mask);
extern "C" int IsCancelPressed_ov002_02161b48(char *menu, int isTouchCancelAllowed);
extern "C" void func_ov002_0215b814(char *arg0);
extern "C" void ConfigureMenuCursors_ov002_02161cf0(char *menu);
extern "C" void OpenAttributesMemberListWindow_ov002_0215e1d0(char *menu);
extern "C" void ReturnToPreviousMenuWindow_ov002_02156e90(char *menu);
extern "C" void OpenAttributesMenu_020d79e0(char *menu, int memberIndex);
extern "C" void* GetZone3D_02012fe4(void);
extern "C" void SaveBMDJEntryVisibility_02017c58(void*);
extern "C" char gSoundEffectManager_02108760[];
extern "C" unsigned short gPartyMemberCardPaletteIndices_ov002_0216cca4[];
extern "C" unsigned short gPartyMemberCardPaletteColor_ov002_0216cc86[];

#define OFF_STATE_02164d14 (0x1000 + 0xbc0)
#define OFF_NEXT_02164d14 (0x1000 + 0xbb8)
#define OFF_LIST_02164d14 (0x2c8 + 0xc00)
#define OFF_SEL_02164d14 (0x1b00 + 0xf6)
#define OFF_FLAGS_02164d14 (0x2000 + 0x47c)
#define K_0E_02164d14 0xe
#define K_0F_02164d14 0xf
#define K_29_02164d14 0x29
#define K_2B_02164d14 0x2b

struct Struct_ov002_02164d14 {
    char unknown_0_[0x60];
    int unknown_60_;
};
// USA: UpdateAttributesMemberListWindow_ov002_02164d14
extern "C" ARM void UpdateAttributesMemberListWindow_ov002_02164d14(char *menu) {
    int step = *(int *) (menu + OFF_STATE_02164d14);
    if (step == 0) {
        func_ov002_0215b814(menu);
        SetNextTextWindowBGLayer_0205de24((struct TextWindowManager_0205de24_2 *) (menu + OFF_LIST_02164d14), 0, 2);
        ConfigureMenuCursors_ov002_02161cf0(menu);
        OpenAttributesMemberListWindow_ov002_0215e1d0(menu);
        *(int *) (menu + OFF_STATE_02164d14) += 1;
    } else if (step == 1) {
        GameState *gameState = GameState::GetInstance();
        if (*(short *) (menu + OFF_SEL_02164d14) != 0) {
            SetTextWindowVisible_0205def8((struct TextWindowManager_0205def8 *) (menu + OFF_LIST_02164d14), 1, 1);
            SetTextWindowVisible_0205def8((struct TextWindowManager_0205def8 *) (menu + OFF_LIST_02164d14), 1, K_0E_02164d14);
            SetTextWindowVisible_0205def8((struct TextWindowManager_0205def8 *) (menu + OFF_LIST_02164d14), 1,
                                                                    K_29_02164d14);
        }
        *(unsigned int *) (menu + OFF_FLAGS_02164d14) |= 4;
        short previousCursorIndex = *(short *) (menu + OFF_SEL_02164d14);
        *(short *) (menu + OFF_SEL_02164d14) =
            GetCursorIndex_0205d794((struct Struct_0205c570 *) (menu + OFF_LIST_02164d14));
        signed char partyOrder[7];
        signed char memberCount;
        Struct_ov002_02164d14 *var5 = (Struct_ov002_02164d14 *) (menu + OFF_LIST_02164d14) + 1;
        int isListStale         = 0;
        GetExistingPartyOrder_020dc4d0(partyOrder, &memberCount);
        int companionCount = isListStale;
        for (int i = 0; i < memberCount; i++) {
            GameObject *memberBase = GetPartyMemberBaseByIndex_0200ff1c(gameState, partyOrder[i]);
            if (memberBase != NULL && IsNPCCompanion_02061bd8((struct PartyMember_0205faf4_11 *) memberBase)) companionCount++;
        }
        memberCount -= companionCount;
        if (memberCount + 1 != (var5 - 1)->unknown_60_) isListStale = 1;
        if ((var5 - 1)->unknown_60_ <= *(short *) (menu + OFF_SEL_02164d14)) isListStale = 1;
        if (isListStale) {
            *(unsigned int *) (menu + OFF_FLAGS_02164d14) &= ~4;
            *(short *) (menu + OFF_SEL_02164d14) = -1;
            ReturnToPreviousMenuWindow_ov002_02156e90(menu);
            *(int *) (menu + OFF_NEXT_02164d14) = K_0E_02164d14;
            *(int *) (menu + OFF_STATE_02164d14) = 0;
            return;
        }
        if (previousCursorIndex != *(short *) (menu + OFF_SEL_02164d14)) return;
        int isConfirmKeyPressed = g_keyManager.TestKeysPressed(0x601);
        int isEntryTouchedAgain = IsEntryTouchedAgain_0205da38((struct TextWindowManager_0205da38*)(menu + OFF_LIST_02164d14), 0x14);
        if ((isConfirmKeyPressed | isEntryTouchedAgain) ? 1 : 0) {
            if (*(unsigned int *) (menu + OFF_FLAGS_02164d14) & 2) return;
            if (*(short *) (menu + OFF_SEL_02164d14) == memberCount) {
                *(unsigned int *) (menu + OFF_FLAGS_02164d14) &= ~4;
                PlaySoundEffect_0205eaa0((struct SoundEffectManager_02108760 *) gSoundEffectManager_02108760, 1, 0);
                *(int *) (menu + OFF_NEXT_02164d14) = K_0F_02164d14;
                *(int *) (menu + OFF_STATE_02164d14) = 0;
                for (int i = 0; i < 4; i++) {
                    unsigned short paletteOffset = gPartyMemberCardPaletteIndices_ov002_0216cca4[i] * 0x20;
                    CleanInvalidateCacheRange((const void*)(gPartyMemberCardPaletteColor_ov002_0216cc86), 2);
                    host_menu_ink(gPartyMemberCardPaletteColor_ov002_0216cc86, 3);
                    LoadToMainBGStandardPalette(gPartyMemberCardPaletteColor_ov002_0216cc86, (unsigned short) (paletteOffset + 2), 2);
                    CleanCacheRange(gPartyMemberCardPaletteColor_ov002_0216cc86, 2);
                }
                return;
            }
            if (partyOrder[*(short *) (menu + OFF_SEL_02164d14)] < 0) return;
            SetGlobalFlags_020466e4((unsigned int *) func_020d6c00(), 1);
            if (IsNPCCompanion_02061bd8(
                    (struct PartyMember_0205faf4_11 *) GetPartyMemberBaseByIndex_0200ff1c(gameState, partyOrder[*(short *) (menu + OFF_SEL_02164d14)])))
            {
                for (int i = 0; i < 4; i++) {
                    short *cursorIndex = (short *) (menu + OFF_SEL_02164d14);
                    (*cursorIndex)++;
                    *cursorIndex          = *cursorIndex % 4;
                    GameObject *var16 = GetPartyMemberBaseByIndex_0200ff1c(gameState, partyOrder[*(short *) (menu + OFF_SEL_02164d14)]);
                    if (var16 != NULL && !IsNPCCompanion_02061bd8((struct PartyMember_0205faf4_11 *) var16)) break;
                }
            }
            OpenAttributesMenu_020d79e0(menu, partyOrder[*(short *) (menu + OFF_SEL_02164d14)]);
            *(int *) (menu + OFF_NEXT_02164d14) = K_2B_02164d14;
            *(int *) (menu + OFF_STATE_02164d14) = 0;
            SaveBMDJEntryVisibility_02017c58(GetZone3D_02012fe4());
        } else if (IsCancelPressed_ov002_02161b48(menu, 1)) {
            *(short *) (menu + OFF_SEL_02164d14) = -1;
            ReturnToPreviousMenuWindow_ov002_02156e90(menu);
        }
    }
}
