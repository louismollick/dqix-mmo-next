#include "host.h"
#include <globaldefs.h>
#include <GameState/GameState.h>
#include <NitroSDK/Cache.h>
#include <NitroSDK/LoadToVRAM.h>
#include "Graphics/OBJSpriteSet.h"


struct TextWindowManager_0205d81c;
struct TextWindow_0204c610;
struct TextWindow_0205d0e0 {
    char unknown_0_[0xac];
    short tileX_ac_;
    short tileY_ae_;
    char unknown_b0_[0x12];
    unsigned short palette_c2_;
};
struct Struct_ov000_021707f0_2 {
    char unknown_0_[0x3b];
    unsigned char : 3;
    unsigned char isCoupDeGraceReady_3b_3_ : 1;
    unsigned char coupDeGraceTurnsLeft_3b_4_ : 4;
};
struct Struct_ov000_021707f0_3 {
    char unknown_0_[0x320];
    char highlightMetatile_320_[0x14];
    int highlightX_334_;
    int highlightY_338_;
    char unknown_33c_[6];
    unsigned char highlightObjIndex_342_;
    char unknown_343_[3];
    unsigned char highlightPriority_346_;
};
struct Struct_ov000_021707f0_4 {
    char unknown_0_[0x54];
};
struct Struct_ov000_021707f0_5 {
    char unknown_0_[0x11c];
    Struct_ov000_021707f0_4 unknown_11c_;
    Struct_ov000_021707f0_3* pMetatiles_170_;
    char unknown_174_[8];
    int selectedMemberIndex_17c_;
    char unknown1_180_[0x1d60 - 0x180];
    signed char windowStack_1d60_[8];
    signed char windowStackTop_1d68_;

    Struct_ov000_021707f0_4* inline_ov000_021707f0() { return &unknown_11c_; }
};
struct Struct_ov000_021707f0 {
    char unknown_0_[0x38];
    TextWindowManager_0205d81c* pWindowManager_38_;
    char unknown1_3c_[0x430 - 0x3c];
    unsigned short highlightColors_430_[2];
    float highlightPulseAngle_434_;
};

extern "C" int GetResources_0200fb8c(int*);
extern "C" void* GetBattleUI_ov000_02160f08(void*);
extern "C" TextWindow_0205d0e0* FindTextWindow_0205d81c(TextWindowManager_0205d81c*, int);
extern "C" int IsTextWindowReady_0204c7cc(unsigned char*);
extern "C" void GetTextWindowEntryRect_0204c610(TextWindow_0204c610*, int, short*, short*, short*, short*);
extern "C" void* func_ov017_021b8468(void*);
extern "C" double ComputeSine_02009424(double);
struct Struct_ov000_02183488 {
    short colorComponent_0_;
    short unknown_2_[2];
};
extern Struct_ov000_02183488 data_ov000_02183488[];
extern Struct_ov000_02183488 data_ov000_0218348a[];
extern Struct_ov000_02183488 data_ov000_0218348c[];

// USA: DrawCoupDeGraceHighlight_ov000_021707f0
extern "C" ARM void DrawCoupDeGraceHighlight_ov000_021707f0(Struct_ov000_021707f0* panel) {
    float blendFactor;
    GameState* gameState = GameState::GetInstance();
    if (!gameState) {
        return;
    }
    GameResources* gameResources = (GameResources*)GetResources_0200fb8c((int*)gameState);
    if (!gameResources || !gameResources->unknown_ptr_3718) {
        return;
    }
    void* battleScene = func_ov017_021b8468(gameResources->unknown_ptr_3718);
    if (!battleScene) {
        return;
    }
    Struct_ov000_021707f0_5* battleUI = (Struct_ov000_021707f0_5*)GetBattleUI_ov000_02160f08(battleScene);
    if (!battleUI) {
        return;
    }
    Struct_ov000_021707f0_4* spriteSet = battleUI->inline_ov000_021707f0();
    if (!spriteSet || !battleUI->pMetatiles_170_) {
        return;
    }
    Struct_ov000_021707f0_3* metatiles = battleUI->pMetatiles_170_;
    if (battleUI->windowStack_1d60_[battleUI->windowStackTop_1d68_] != 13) {
        return;
    }
    short entryX = 0;
    short entryY = 0;
    short entryWidth = 0;
    short entryHeight = 0;
    TextWindow_0205d0e0* commandWindow = FindTextWindow_0205d81c(panel->pWindowManager_38_, 13);
    signed char colorRow = 0;
    short isReady = 0;
    GameObject* selectedMember = GameState::GetInstance()->GetCombatantByIndex(battleUI->selectedMemberIndex_17c_);
    if (selectedMember) {
        Struct_ov000_021707f0_2* currentStats = (Struct_ov000_021707f0_2*)selectedMember->currentStats_;
        if (currentStats->isCoupDeGraceReady_3b_3_) {
            if (currentStats->coupDeGraceTurnsLeft_3b_4_ == 1) {
                colorRow = 4;
                isReady = 1;
            } else {
                isReady = 1;
                if (currentStats->coupDeGraceTurnsLeft_3b_4_ == 0) {
                    colorRow = 0;
                }
            }
        }
    }
    if (!commandWindow || !isReady) {
        return;
    }
    if (!IsTextWindowReady_0204c7cc((unsigned char*)commandWindow)) {
        return;
    }
    if (commandWindow->palette_c2_) {
        return;
    }
    short windowTileX = commandWindow->tileX_ac_;
    short windowTileY = commandWindow->tileY_ae_;
    GetTextWindowEntryRect_0204c610((TextWindow_0204c610*)commandWindow, 5, &entryX, &entryY, &entryWidth, &entryHeight);
    metatiles->highlightX_334_ = (entryX + (short)(windowTileX * 8)) << 12;
    metatiles->highlightY_338_ = (entryY + (short)(windowTileY * 8)) << 12;
    metatiles->highlightObjIndex_342_ = 0x7c;
    metatiles->highlightPriority_346_ = 0;
    if (colorRow) {
        float blinkSine = (float)ComputeSine_02009424(panel->highlightPulseAngle_434_);
        int isBlinkOn = 0;
        if (blinkSine >= 0.5f) {
            isBlinkOn = 1;
        }
        isReady = 0;
        for (; isReady < 2; colorRow += 2, ++isReady) {
            int blinkColorRow = colorRow + isBlinkOn;
            panel->highlightColors_430_[isReady] = data_ov000_02183488[blinkColorRow].colorComponent_0_ |
                (data_ov000_0218348a[blinkColorRow].colorComponent_0_ << 5) | (data_ov000_0218348c[blinkColorRow].colorComponent_0_ << 10);
        }
    } else {
        blendFactor = (float)ComputeSine_02009424(panel->highlightPulseAngle_434_);
        isReady = 0;
        for (; isReady < 2; colorRow += 2, ++isReady) {
            int startColorRow = colorRow;
            int endColorRow = colorRow + 1;
            short red = data_ov000_02183488[startColorRow].colorComponent_0_ +
                (int)((data_ov000_02183488[endColorRow].colorComponent_0_ - data_ov000_02183488[startColorRow].colorComponent_0_) * blendFactor);
            short green = data_ov000_0218348a[startColorRow].colorComponent_0_ +
                (int)((data_ov000_0218348a[endColorRow].colorComponent_0_ - data_ov000_0218348a[startColorRow].colorComponent_0_) * blendFactor);
            short blue = data_ov000_0218348c[startColorRow].colorComponent_0_ +
                (int)((data_ov000_0218348c[endColorRow].colorComponent_0_ - data_ov000_0218348c[startColorRow].colorComponent_0_) * blendFactor);
            panel->highlightColors_430_[isReady] = red | (green << 5) | (blue << 10);
        }
    }
    CleanInvalidateCacheRange((const void*)(panel->highlightColors_430_), 4);
    for (int i = 0; i < 2; i++) host_window_tint(&panel->highlightColors_430_[i], panel->highlightColors_430_[i]);
    LoadToSubObjStandardPalette(panel->highlightColors_430_, 0x142, 4);
    ((OBJSpriteSet*)(spriteSet))->DrawMetatile((OBJSpriteSet::Metatile*)(metatiles->highlightMetatile_320_));
}
