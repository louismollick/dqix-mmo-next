#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "Graphics/SPRSprite.h"

struct GameState;
struct Struct_ov000_02161e30;
struct Struct_ov026_021d8ba0_4;
struct SPRSprite_02015ef4_2;

struct Struct_ov026_021dddcc {
    int coordinates_0_[3];
};

struct Struct_ov026_021de6cc {
    short combatantIndices_0_[4];
};

struct Struct_ov026_021de802 {
    short combatantIndices_0_[8];
};

struct Struct_ov026_021d8ba0_6 {
    char unknown_0_[0x10];
    signed char unknown_10_[8];
    signed char windowStackTop_18_;
    char unknown_19_[0x3];
    signed char commandType_1c_;
    signed char enemyTargetSlot_1d_;
    char unknown_1e_[0x10];
    signed char targetMemberIndex_2e_;
};

struct Struct_ov000_0215ab88 {
    char unknown_0_[0x4];
    short unknown_4_;
    char unknown_6_[0x3e];
    Struct_ov026_021dddcc unknown_44_;
};

struct Struct_ov026_021dddcc_2 {
    char unknown_0_[0x80];
    unsigned short tint_80_;
    char unknown_82_[0x6];
};

struct BattleScene_ov000_02160da0 {
    char unknown1_0_[0x29c];
    Struct_ov000_02161e30* pBattle_29c_;
    char unknown_2a0_[0xc08];
    int unknown_ea8_;
    int step_eac_;
    char unknown_eb0_[0x28b0];
    char unknown_3760_[0x17c];
    int selectedMemberIndex_38dc_;
    char unknown_38e0_[0x1d20];
    Struct_ov026_021dddcc_2 cursorSprites_5600_[2];
    char unknown_5710_[0x2002];
    signed char unknown_7712_;
};

struct Struct_ov026_021def00 {
    float bobSine_0_;
    float bobAngle_4_;
};

extern "C" {
GameState* _ZN9GameState11GetInstanceEv();
Struct_ov000_0215ab88* _ZN9GameState21GetPartyMemberByIndexEi(GameState* arg0, int arg1);
unsigned char* func_02053c6c(unsigned char* arg0);
char* GetPartyMemberColorPalettes_020a6084();
Struct_ov026_021d8ba0_6* FindPartyMemberPanel_ov026_021dae60(Struct_ov026_021d8ba0_4* battleUI, int memberIndex);
int IsPanelMemberIncapacitated_ov000_021719f8(int* panel);
int GetEnemyTargetGroupIndex_ov000_021761c8(char* battleUI, int enemyTargetSlot);
int GetEnemyTargetCombatantIndex_ov000_021761ec(char* battleUI, int enemyTargetSlot);
Struct_ov000_0215ab88* GetEnemyByIndex_0200fea4(GameState* gameState, int index);
void* func_020100bc(GameState* arg0);
int _ZNK8Object3D9GetHeightEv(Struct_ov000_0215ab88* arg0);
int func_0202ec84(void* arg0, Struct_ov026_021dddcc* arg1, int* arg2, int* arg3);
int func_ov000_0217fd60(void* arg0, int arg1);
int CollectPartyCombatantIndices_ov000_0215e9fc(Struct_ov000_02161e30* battle, short* indices, int maxCount, int filterFlags);
int CollectEnemyCombatantIndices_ov000_0215eb1c(Struct_ov000_02161e30* battle, short* indices, int maxCount, int filterFlags);
int CollectEnemyGroupCombatantIndices_ov000_02153e78(Struct_ov000_02161e30* battle, short* indices, int maxCount, int groupIndex, int filterFlags);
int func_ov000_02171ffc(Struct_ov026_021d8ba0_6* arg0);
double ComputeSine_02009424(double angle);
void __clear(void* arg0, int arg1);
}

extern Struct_ov026_021de6cc data_ov026_021de7fa;
extern Struct_ov026_021de802 data_ov026_021de802;
extern Struct_ov026_021de802 data_ov026_021de812;
extern Struct_ov026_021de802 data_ov026_021de822;
extern Struct_ov026_021def00 data_ov026_021def00;

#define IN_RANGE(x) (((x) >= 0 && (x) <= 3) ? 1 : 0)

static inline void inline_ov026_021dddcc() {
    Draw::push();
}

static inline void inline_ov026_021dddcc_2(int arg0) {
    Draw::pop(arg0);
}

static inline void inline_ov026_021dddcc_3(int arg0, int arg1, int arg2) {
    Draw::translate(arg0, arg1, arg2);
}

// USA: DrawEnemyTargetCursors_ov026_021dddcc
extern "C" ARM void DrawEnemyTargetCursors_ov026_021dddcc(BattleScene_ov000_02160da0* battleScene) {
    Struct_ov026_021de802 enemyIndices;
    short otherCursorCounts[8];
    short cursorOffsets[8];
    unsigned short cursorColors[4];
    Struct_ov026_021de6cc partyIndices;
    short targetCounts[4];
    GameState* gameState = _ZN9GameState11GetInstanceEv();
    Struct_ov000_02161e30* battle = battleScene->pBattle_29c_;
    char* colorPalettes;
    signed char partyMemberIndex;
    int partyCount;
    int enemyCount;
    int i;
    int enemySlot;
    int k;

    if (battleScene->unknown_ea8_ != 7 || battleScene->step_eac_ != 4) {
        return;
    }
    if (func_ov000_0217fd60(battleScene->unknown_3760_, -1) == 0) {
        return;
    }
    if (battleScene->unknown_7712_ != 0) {
        return;
    }

    __clear(cursorColors, sizeof(cursorColors));
    colorPalettes = GetPartyMemberColorPalettes_020a6084();
    for (partyMemberIndex = 0; partyMemberIndex < 4; partyMemberIndex++) {
        Struct_ov000_0215ab88* partyMember = _ZN9GameState21GetPartyMemberByIndexEi(gameState, partyMemberIndex);
        if (partyMember != 0) {
            unsigned char* memberData = func_02053c6c((unsigned char*)partyMember);
            if (memberData != 0) {
                cursorColors[partyMemberIndex] = *(unsigned short*)(colorPalettes + memberData[0x56a] * 0x20 + 0x1e);
            }
        }
    }

    partyIndices = data_ov026_021de7fa;
    partyCount = CollectPartyCombatantIndices_ov000_0215e9fc(battle, partyIndices.combatantIndices_0_, 4, 0);
    enemyIndices = data_ov026_021de802;
    enemyCount = CollectEnemyCombatantIndices_ov000_0215eb1c(battle, enemyIndices.combatantIndices_0_, 8, 1);
    __clear(targetCounts, sizeof(targetCounts));
    __clear(otherCursorCounts, sizeof(otherCursorCounts));
    __clear(cursorOffsets, sizeof(cursorOffsets));

    for (i = 0; i < partyCount; i++) {
        int memberIndex = partyIndices.combatantIndices_0_[i];
        Struct_ov026_021d8ba0_6* panel = FindPartyMemberPanel_ov026_021dae60((Struct_ov026_021d8ba0_4*)battleScene->unknown_3760_, memberIndex);
        int isPartyTarget;
        int targetGroupIndex;
        int targetIndex;
        if (panel == 0) continue;
        if (IsPanelMemberIncapacitated_ov000_021719f8((int*)panel) != 0) continue;
        if (panel->commandType_1c_ == 6) continue;
        isPartyTarget = 0;
        if (panel->targetMemberIndex_2e_ >= 0) {
            isPartyTarget = panel->targetMemberIndex_2e_ <= 3;
        }
        if (isPartyTarget) continue;
        if (panel->unknown_10_[panel->windowStackTop_18_] != 0xe && panel->unknown_10_[panel->windowStackTop_18_] != 0x64) continue;
        targetIndex = panel->enemyTargetSlot_1d_;
        if (targetIndex < 0) continue;
        targetGroupIndex = GetEnemyTargetGroupIndex_ov000_021761c8(battleScene->unknown_3760_, targetIndex);
        targetIndex = GetEnemyTargetCombatantIndex_ov000_021761ec(battleScene->unknown_3760_, targetIndex);
        switch (func_ov000_02171ffc(panel)) {
        case 3:
            targetCounts[i] = enemyCount;
            if (memberIndex != battleScene->selectedMemberIndex_38dc_) {
                int j;
                for (j = 0; j < enemyCount; j++) {
                    int listedEnemySlot = enemyIndices.combatantIndices_0_[j] - 0xc0;
                    if (listedEnemySlot >= 0 && listedEnemySlot < 8) {
                        otherCursorCounts[listedEnemySlot]++;
                    }
                }
            }
            break;
        case 4: {
            Struct_ov026_021de802 groupEnemyIndices;
            groupEnemyIndices = data_ov026_021de812;
            targetCounts[i] = CollectEnemyGroupCombatantIndices_ov000_02153e78(battle, groupEnemyIndices.combatantIndices_0_, 8, targetGroupIndex, 1);
            if (memberIndex != battleScene->selectedMemberIndex_38dc_) {
                int j;
                for (j = 0; j < targetCounts[i]; j++) {
                    int groupEnemySlot = groupEnemyIndices.combatantIndices_0_[j] - 0xc0;
                    if (groupEnemySlot >= 0 && groupEnemySlot < 8) {
                        otherCursorCounts[groupEnemySlot]++;
                    }
                }
            }
            break;
        }
        case 2:
            if (IN_RANGE(targetIndex)) continue;
            targetCounts[i] = 1;
            if (memberIndex != battleScene->selectedMemberIndex_38dc_) {
                int singleEnemySlot = targetIndex - 0xc0;
                if (singleEnemySlot >= 0 && singleEnemySlot < 8) {
                    otherCursorCounts[singleEnemySlot]++;
                }
            }
            break;
        }
    }

    for (enemySlot = 0; enemySlot < 8; enemySlot++) {
        cursorOffsets[enemySlot] = otherCursorCounts[enemySlot] * -5;
    }

    data_ov026_021def00.bobAngle_4_ += 0.1f;
    if (6.28f < data_ov026_021def00.bobAngle_4_) {
        data_ov026_021def00.bobAngle_4_ -= 6.28f;
    }
    {
        float bobAngle = data_ov026_021def00.bobAngle_4_;
        if (6.28f < bobAngle) {
            bobAngle -= 6.28f;
        }
        data_ov026_021def00.bobSine_0_ = ComputeSine_02009424((double)(bobAngle));
    }

    for (k = 0; k < partyCount; k++) {
        unsigned char isGroupTarget;
        int cursorMemberIndex = partyIndices.combatantIndices_0_[k];
        isGroupTarget = 0;
        Struct_ov026_021d8ba0_6* cursorPanel = FindPartyMemberPanel_ov026_021dae60((Struct_ov026_021d8ba0_4*)battleScene->unknown_3760_, cursorMemberIndex);
        int hasPartyTarget;
        int cursorTargetIndex;
        int cursorGroupIndex;
        int targetScope;
        short targetCount;
        int j;
        if (cursorPanel == 0) continue;
        if (IsPanelMemberIncapacitated_ov000_021719f8((int*)cursorPanel) != 0) continue;
        if (cursorPanel->commandType_1c_ == 6) continue;
        hasPartyTarget = 0;
        if (cursorPanel->targetMemberIndex_2e_ >= 0) {
            hasPartyTarget = cursorPanel->targetMemberIndex_2e_ <= 3;
        }
        if (hasPartyTarget) continue;
        if (cursorPanel->unknown_10_[cursorPanel->windowStackTop_18_] != 0xe && cursorPanel->unknown_10_[cursorPanel->windowStackTop_18_] != 0x64) continue;
        cursorTargetIndex = cursorPanel->enemyTargetSlot_1d_;
        if (cursorTargetIndex < 0) continue;
        cursorGroupIndex = GetEnemyTargetGroupIndex_ov000_021761c8(battleScene->unknown_3760_, cursorTargetIndex);
        cursorTargetIndex = GetEnemyTargetCombatantIndex_ov000_021761ec(battleScene->unknown_3760_, cursorTargetIndex);
        targetScope = func_ov000_02171ffc(cursorPanel);
        Struct_ov026_021de802 targetIndices;
        targetIndices = data_ov026_021de822;
        targetCount = 0;
        switch (targetScope) {
        case 3:
            targetCount = CollectEnemyCombatantIndices_ov000_0215eb1c(battle, targetIndices.combatantIndices_0_, 8, 1);
            if (targetCount == 0) continue;
            break;
        case 4:
            isGroupTarget = 1;
            targetCount = CollectEnemyGroupCombatantIndices_ov000_02153e78(battle, targetIndices.combatantIndices_0_, 8, cursorGroupIndex, isGroupTarget);
            if (targetCount == 0) continue;
            break;
        case 2:
            if (IN_RANGE(cursorTargetIndex)) continue;
            targetIndices.combatantIndices_0_[0] = cursorTargetIndex;
            targetCount = 1;
            break;
        }
        for (j = 0; j < targetCount; j++) {
            Struct_ov000_0215ab88* enemy = GetEnemyByIndex_0200fea4(gameState, targetIndices.combatantIndices_0_[j]);
            int cursorEnemySlot;
            if (enemy == 0) continue;
            cursorEnemySlot = enemy->unknown_4_ - 0xc0;
            if (cursorEnemySlot < 0) continue;
            if (cursorEnemySlot >= 8) continue;
            if (cursorMemberIndex == battleScene->selectedMemberIndex_38dc_) {
                Struct_ov026_021dddcc bobDirection;
                Struct_ov026_021dddcc bobOffset;
                Struct_ov026_021dddcc cursorPosition;
                int screenX, screenY;
                int cursorHeight;
                void* camera;
                Struct_ov026_021dddcc_2* cursorSprite;
                bobDirection.coordinates_0_[1] = 1;
                bobDirection.coordinates_0_[0] = 1;
                bobDirection.coordinates_0_[2] = 0;
                Vector3fix_Normalize((const Vector3i*)(&bobDirection), (Vector3i*)(&bobOffset));
                bobOffset.coordinates_0_[0] = (float)bobOffset.coordinates_0_[0] * (0.2f * data_ov026_021def00.bobSine_0_);
                bobOffset.coordinates_0_[1] = (float)bobOffset.coordinates_0_[1] * (0.2f * data_ov026_021def00.bobSine_0_);
                camera = func_020100bc(gameState);
                cursorPosition = enemy->unknown_44_;
                cursorPosition.coordinates_0_[1] += _ZNK8Object3D9GetHeightEv(enemy);
                Vector3fix_Add((const Vector3i*)(&cursorPosition), (const Vector3i*)(&bobOffset), (Vector3i*)(&cursorPosition));
                func_0202ec84(camera, &cursorPosition, &screenX, &screenY);
                cursorHeight = 0x18;
                if (isGroupTarget != 0) {
                    if (cursorTargetIndex == targetIndices.combatantIndices_0_[j]) {
                        cursorHeight = 0x20;
                    }
                }
                cursorSprite = &battleScene->cursorSprites_5600_[0];
                cursorSprite->tint_80_ = cursorColors[cursorMemberIndex];
                inline_ov026_021dddcc();
                inline_ov026_021dddcc_3((screenX + cursorOffsets[cursorEnemySlot]) << 12, (screenY + 3 - cursorHeight) << 12, 0x1000);
                ((SPRSprite*)(cursorSprite))->DrawAnimatedNoRotation(1);
                inline_ov026_021dddcc_2(1);
            } else {
                Struct_ov026_021dddcc otherDirection;
                Struct_ov026_021dddcc otherOffset;
                Struct_ov026_021dddcc otherPosition;
                int otherScreenX, otherScreenY;
                void* otherCamera;
                Struct_ov026_021dddcc_2* otherSprite;
                otherDirection.coordinates_0_[1] = 1;
                otherDirection.coordinates_0_[2] = 0;
                otherDirection.coordinates_0_[0] = 0;
                Vector3fix_Normalize((const Vector3i*)(&otherDirection), (Vector3i*)(&otherOffset));
                otherOffset.coordinates_0_[0] = 0;
                otherOffset.coordinates_0_[1] = 0;
                otherCamera = func_020100bc(gameState);
                otherPosition = enemy->unknown_44_;
                otherPosition.coordinates_0_[1] += _ZNK8Object3D9GetHeightEv(enemy);
                Vector3fix_Add((const Vector3i*)(&otherPosition), (const Vector3i*)(&otherOffset), (Vector3i*)(&otherPosition));
                func_0202ec84(otherCamera, &otherPosition, &otherScreenX, &otherScreenY);
                otherSprite = &battleScene->cursorSprites_5600_[1];
                otherSprite->tint_80_ = cursorColors[cursorMemberIndex];
                inline_ov026_021dddcc();
                inline_ov026_021dddcc_3((otherScreenX + cursorOffsets[cursorEnemySlot]) << 12, (otherScreenY - 0x18) << 12, 0);
                ((SPRSprite*)(otherSprite))->DrawAnimatedNoRotation(1);
                inline_ov026_021dddcc_2(1);
            }
            cursorOffsets[cursorEnemySlot] += 10;
        }
    }
}
