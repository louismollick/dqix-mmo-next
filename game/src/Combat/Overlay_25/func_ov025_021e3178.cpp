#include "Resource/ActionDataTables.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "Graphics/Vector.h"
#include "NitroSDK/Matrix.h"

enum { Enum_ov025_021e3178_12 = 0xc, Enum_ov025_021e3178_336 = 0x150, Enum_ov025_021e3178_28629 = 0x6fd5 };

struct Struct_ov025_021e3178_5 { int unknown_0_, unknown_4_, unknown_8_; };

struct Struct_ov025_021e3178_6 {
    char unknown_0_[8];
    unsigned short label_8_;
    unsigned short condition_a_;
    int distanceLimit_c_;
};

struct Struct_ov025_021e3178_7 {
    char unknown_0_[0x20];
    unsigned short combatantIndex_20_;
    char unknown_22_[0xe];
    struct Struct_ov025_021e3178_7* pNext_30_;
};

struct Struct_ov025_021e3178_8 {
    struct Struct_ov025_021e3178_8* pFirstResult_0_;
    char unknown_4_[0xa];
    short combatantIndex_e_;
    char unknown_10_[0xb];
    unsigned char stolenGold_1b_;
    char unknown_1c_[4];
    struct Struct_ov025_021e3178_8* pNext_20_;
};

struct Struct_ov025_021e3178_9 {
    short actionId_0_;
    char unknown_2_[2];
    short stolenItemId_4_;
    char unknown_6_[2];
    unsigned char actorCount_8_;
    unsigned char targetCount_9_;
    char unknown_a_[6];
    struct Struct_ov025_021e3178_7* pFirstActor_10_;
    struct Struct_ov025_021e3178_8* pFirstTarget_14_;
    unsigned short messageId_18_;
};

struct Struct_ov025_021e3178 {
    char unknown_0_[0x14];
    unsigned char redirectKinds_14_[3];
    unsigned char indexCount_17_;
    char unknown_18_[4];
    unsigned char unknown_1c_;
    char unknown_1d_[3];
    unsigned short combatantIndex_20_;
    char unknown_22_[4];
    unsigned char resultCounts_26_[6];
};

static inline unsigned char* inline_02000c9c_9(Struct_ov025_021e3178* arg0) { return arg0->redirectKinds_14_; }

struct Struct_ov025_021e3178_2 {
    char unknown_0_[0x18];
    unsigned int unknown_18_0_ : 5;
    unsigned int effect_18_5_ : 7;
    unsigned int unknown_19_4_ : 20;
};

struct Struct_ov025_021e3178_3 {
    char unknown_0_[6];
    unsigned short itemId_6_;
    char unknown_8_[4];
};

struct Struct_ov025_021e3178_4 {
    char unknown_0_[Enum_ov025_021e3178_336];
    unsigned char* pPartyMemberData_150_;
};

extern int data_ov025_021ef988;
extern int gCheckedActionResultFlags_ov025_021eef40[];

extern "C" void SetBACTSkipLabel_ov025_021eb044(void* state, int label);
extern "C" int HasActionResultFlag_ov000_0215fd90(void* result, unsigned char flagIndex);
extern "C" void GetPartyMemberCommand_ov000_02162c14(void* battleScene, int memberIndex, struct Struct_ov025_021e3178_3* command);
extern "C" void* GetBattleScene_ov000_02160130(void);
extern "C" struct Struct_ov025_021e3178_2* FindActionData_02079e2c(char*, int);
struct BattleAction_ov000_0215440c_2;
extern "C" struct Struct_ov025_021e3178* GetActionActor_ov000_02160094(BattleAction_ov000_0215440c_2*, int);
struct BattleAction_ov000_0215440c;
extern "C" struct Struct_ov025_021e3178* GetActionTarget_ov000_021600f8(BattleAction_ov000_0215440c*, int);
extern "C" struct Struct_ov025_021e3178* GetActorResult_ov000_0215feb4(char*, int, int);
extern "C" void* GetTargetResult_ov000_0215fff4(void* target, int index, int listIndex);
extern "C" int IsDoubleAttackWeaponEquipped_020850d0(unsigned char* memberData);
extern "C" void __clear(void* arg0, int arg1);

#define NOTIFY() SetBACTSkipLabel_ov025_021eb044(*(void**)((char*)&data_ov025_021ef988 + Enum_ov025_021e3178_12), command->label_8_)

// USA: RunBACTBranchCommand_ov025_021e3178
extern "C" ARM int RunBACTBranchCommand_ov025_021e3178(struct Struct_ov025_021e3178_6* command, struct Struct_ov025_021e3178_9* action) {
    GameState* gameState = GameState::GetInstance();
    if (command->label_8_ == 0) return 1;
    switch (command->condition_a_) {
    case 1:
    case 2:
    case 3:
    case 4: {
        Vector3fix actorCenter;
        struct Struct_ov025_021e3178_7* actor;
        void* actorObject;
        int actorCount;
        int actorRadius;
        __clear(&actorCenter, 0xc);
        actorCount = 0;
        actorRadius = 0;
        for (actor = action->pFirstActor_10_; actor; actor = actor->pNext_30_) {
            actorObject = gameState->GetGameObjectByIndex(actor->combatantIndex_20_);
            if (actorObject) {
                Struct_ov025_021e3178_5 actorPosition = *(Struct_ov025_021e3178_5*)((char*)actorObject + 0x44);
                Vector3fix_Add(&actorCenter, (Vector3fix*)&actorPosition, &actorCenter);
                actorRadius += ((Object3D*)actorObject)->GetRadius() / 2;
                actorCount++;
            }
        }
        if (actorCount > 0) {
            int actorCountFix = actorCount << 12;
            Vector3fixMultiplyScalar(&actorCenter, fix32_Divide(0x1000, actorCountFix), &actorCenter);
            actorRadius = fix32_Divide(actorRadius, actorCountFix);
        }
        Vector3fix targetCenter;
        __clear(&targetCenter, 0xc);
        int targetCount = 0;
        int targetRadius = 0;
        for (struct Struct_ov025_021e3178_8* target = action->pFirstTarget_14_; target; target = target->pNext_20_) {
            void* targetObject = gameState->GetGameObjectByIndex(target->combatantIndex_e_);
            if (targetObject) {
                Struct_ov025_021e3178_5 targetPosition = *(Struct_ov025_021e3178_5*)((char*)targetObject + 0x44);
                Vector3fix_Add(&targetCenter, (Vector3fix*)&targetPosition, &targetCenter);
                targetRadius += ((Object3D*)targetObject)->GetRadius() / 2;
                targetCount++;
            }
        }
        if (targetCount > 0) {
            int targetCountFix = targetCount << 12;
            Vector3fixMultiplyScalar(&targetCenter, fix32_Divide(0x1000, targetCountFix), &targetCenter);
            targetRadius = fix32_Divide(targetRadius, targetCountFix);
        }
        int distance = Vector3fix_Distance(&actorCenter, &targetCenter) - actorRadius - targetRadius;
        switch (command->condition_a_) {
        case 1:
            if (distance < command->distanceLimit_c_) NOTIFY();
            break;
        case 2:
            if (distance > command->distanceLimit_c_) NOTIFY();
            break;
        case 3:
            if (distance <= command->distanceLimit_c_) NOTIFY();
            break;
        case 4:
            if (distance >= command->distanceLimit_c_) NOTIFY();
            break;
        }
        break;
    }
    case 5: {
        if (action->actorCount_8_ == 1 && action->targetCount_9_ == 1) {
            struct Struct_ov025_021e3178* actor = GetActionActor_ov000_02160094((BattleAction_ov000_0215440c_2*)action, 0);
            struct Struct_ov025_021e3178* target = GetActionTarget_ov000_021600f8((BattleAction_ov000_0215440c*)action, 0);
            if (actor && target) {
                if (actor->combatantIndex_20_ == *(short*)((char*)target + 0xe)) NOTIFY();
            }
        }
        break;
    }
    case 6: {
        struct Struct_ov025_021e3178_2* actionData = FindActionData_02079e2c((char*)GetActionTables_020797dc(), action->actionId_0_);
        if (!actionData) return 0;
        unsigned short actionId = action->actionId_0_;
        if (actionId == 0x74) {
            for (struct Struct_ov025_021e3178_8* target = action->pFirstTarget_14_; target; target = target->pNext_20_) {
                if (target->stolenGold_1b_) {
                    NOTIFY();
                    return 1;
                }
            }
        } else if (actionId == 0xa5) {
            if (action->stolenItemId_4_ > 0) {
                NOTIFY();
                return 1;
            }
        } else if (actionData->effect_18_5_ == 0x12) {
            for (struct Struct_ov025_021e3178_8* target = action->pFirstTarget_14_; target; target = target->pNext_20_) {
                for (struct Struct_ov025_021e3178_8* result = target->pFirstResult_0_; result; result = result->pNext_20_) {
                    if (HasActionResultFlag_ov000_0215fd90(result, 3)) {
                        NOTIFY();
                        return 1;
                    }
                }
            }
        }
        break;
    }
    case 11: {
        if (action->targetCount_9_ == 0) break;
        struct Struct_ov025_021e3178* target = GetActionTarget_ov000_021600f8((BattleAction_ov000_0215440c*)action, 0);
        if (!target) break;
        for (int i = 0; i < target->indexCount_17_; i++) {
            int redirectKind = ((unsigned char*)((int)target + 0x14))[i];
            if (!(redirectKind != 8 && redirectKind != 6 && redirectKind != 7)) {
                NOTIFY();
                break;
            }
        }
        break;
    }
    case 10: {
        if (action->targetCount_9_ == 0) break;
        for (int i = 0; i < action->targetCount_9_; i++) {
            struct Struct_ov025_021e3178* target = GetActionTarget_ov000_021600f8((BattleAction_ov000_0215440c*)action, i);
            if (target) {
                unsigned char* redirectKinds = target->redirectKinds_14_;
                for (int j = 1; j < target->indexCount_17_; j++) {
                    int redirectKind = redirectKinds[j];
                    if (redirectKind == 3) {
                        NOTIFY();
                        break;
                    }
                    if (redirectKind == 8 || redirectKind == 7 || redirectKind == 6) break;
                }
            }
        }
        break;
    }
    case 7: {
        if (action->targetCount_9_ == 0) break;
        for (int i = 0; i < action->targetCount_9_; i++) {
            struct Struct_ov025_021e3178* target = GetActionTarget_ov000_021600f8((BattleAction_ov000_0215440c*)action, i);
            if (target) {
                unsigned char* redirectKinds = target->redirectKinds_14_;
                for (int j = 1; j < target->indexCount_17_; j++) {
                    int redirectKind = redirectKinds[j];
                    if (!(redirectKind != 2 && redirectKind != 5 && redirectKind != 4 && redirectKind != 3)) {
                        NOTIFY();
                        break;
                    }
                }
            }
        }
        break;
    }
    case 13: {
        if (action->targetCount_9_ == 0) break;
        for (int i = 0; i < action->targetCount_9_; i++) {
            struct Struct_ov025_021e3178* target = GetActionTarget_ov000_021600f8((BattleAction_ov000_0215440c*)action, i);
            if (target) {
                for (int j = 1; j < target->indexCount_17_; j++) {
                    if (target->redirectKinds_14_[j] == 1) {
                        NOTIFY();
                        break;
                    }
                }
            }
        }
        break;
    }
    case 8: {
        for (int i = 0; i < action->actorCount_8_; i++) {
            struct Struct_ov025_021e3178* actor = GetActionActor_ov000_02160094((BattleAction_ov000_0215440c_2*)action, i);
            if (actor) {
                for (int j = 0; j < 6; j++) {
                    if (actor->resultCounts_26_[j]) {
                        NOTIFY();
                        break;
                    }
                }
            }
        }
        break;
    }
    case 12:
    case 14:
    case 17: {
        for (int i = 0; i < action->actorCount_8_; i++) {
            struct Struct_ov025_021e3178* actor = GetActionActor_ov000_02160094((BattleAction_ov000_0215440c_2*)action, i);
            if (actor) {
                for (int j = 0; j < 6; j++) {
                    int isBranchTaken = 0;
                    for (int k = 0; k < actor->resultCounts_26_[j]; k++) {
                        void* result = GetActorResult_ov000_0215feb4((char*)actor, k, j & 0xff);
                        if (result) {
                            if (HasActionResultFlag_ov000_0215fd90(result, 0x22) && command->condition_a_ == 0xc) {
                                NOTIFY();
                                isBranchTaken = 1;
                                break;
                            }
                            if (HasActionResultFlag_ov000_0215fd90(result, 0x25) && command->condition_a_ == 0xe) {
                                NOTIFY();
                                isBranchTaken = 1;
                                break;
                            }
                            if (command->condition_a_ == 0x11 && (HasActionResultFlag_ov000_0215fd90(result, 0x23) || HasActionResultFlag_ov000_0215fd90(result, 7))) {
                                NOTIFY();
                                isBranchTaken = 1;
                                break;
                            }
                        }
                    }
                    if (isBranchTaken) break;
                }
            }
        }
        break;
    }
    case 15: {
        void* battleScene = GetBattleScene_ov000_02160130();
        if (battleScene && *(unsigned char*)((char*)battleScene + Enum_ov025_021e3178_28629)) NOTIFY();
        break;
    }
    case 22:
        if (action->messageId_18_ == 0x1ef) {
            NOTIFY();
            break;
        }
    case 16: {
        for (struct Struct_ov025_021e3178_8* target = action->pFirstTarget_14_; target; target = target->pNext_20_) {
            for (struct Struct_ov025_021e3178_8* result = target->pFirstResult_0_; result; result = result->pNext_20_) {
                if (HasActionResultFlag_ov000_0215fd90(result, 7)) {
                    NOTIFY();
                    return 1;
                }
            }
        }
        break;
    }
    case 18: {
        struct Struct_ov025_021e3178_7* actor = action->pFirstActor_10_;
        if (!actor) break;
        int memberIndex = actor->combatantIndex_20_;
        void* battleScene = GetBattleScene_ov000_02160130();
        if (!battleScene) break;
        struct Struct_ov025_021e3178_3 memberCommand;
        GetPartyMemberCommand_ov000_02162c14(battleScene, memberIndex, &memberCommand);
        if (memberCommand.itemId_6_ == 0x520e) {
            NOTIFY();
            return 1;
        }
        break;
    }
    case 23: {
        struct Struct_ov025_021e3178_7* actor = action->pFirstActor_10_;
        if (!actor) break;
        int actorIndex = actor->combatantIndex_20_;
        GameState* currentGameState = GameState::GetInstance();
        if (!currentGameState) break;
        struct Struct_ov025_021e3178_4* partyMember = (Struct_ov025_021e3178_4*)GetPartyMemberBaseByIndex_0200ff1c(currentGameState, actorIndex);
        if (!partyMember) break;
        if (IsDoubleAttackWeaponEquipped_020850d0(partyMember->pPartyMemberData_150_)) {
            NOTIFY();
            return 1;
        }
        break;
    }
    case 19:
    case 20:
    case 21: {
        if (action->targetCount_9_ == 0) break;
        int hasSelfRedirect = 0;
        int hasCriticalHit = 0;
        for (int i = 0; i < action->targetCount_9_; i++) {
            struct Struct_ov025_021e3178* target = GetActionTarget_ov000_021600f8((BattleAction_ov000_0215440c*)action, i);
            if (target) {
                for (int j = 1; j < target->indexCount_17_; j++) {
                    if (target->redirectKinds_14_[j] == 0xa) {
                        hasSelfRedirect = 1;
                        if (command->condition_a_ == 0x14) {
                            NOTIFY();
                            break;
                        }
                    }
                }
                struct Struct_ov025_021e3178_7* firstResult = *(struct Struct_ov025_021e3178_7**)target;
                if (firstResult && *(unsigned char*)((char*)firstResult + 0x1c)) {
                    hasCriticalHit = 1;
                    if (command->condition_a_ == 0x13) {
                        NOTIFY();
                        break;
                    }
                }
            }
        }
        if (command->condition_a_ == 0x15 && hasSelfRedirect && hasCriticalHit) NOTIFY();
        break;
    }
    case 9: {
        struct Struct_ov025_021e3178_2* actionData = FindActionData_02079e2c((char*)GetActionTables_020797dc(), action->actionId_0_);
        if (!actionData) return 0;
        struct Struct_ov025_021e3178* target = GetActionTarget_ov000_021600f8((BattleAction_ov000_0215440c*)action, 0);
        if (!target) return 0;
        if (!target) return 0;
        void* result = GetTargetResult_ov000_0215fff4(target, 0, 0);
        if (!result) return 0;
        if (!result) return 0;
        for (int* checkedFlag = gCheckedActionResultFlags_ov025_021eef40; *checkedFlag != -1; checkedFlag++) {
            if (HasActionResultFlag_ov000_0215fd90(result, *checkedFlag)) {
                NOTIFY();
                return 1;
            }
        }
        break;
    }
    default:
    case 0:
        NOTIFY();
        break;
    }
    return 1;
}
