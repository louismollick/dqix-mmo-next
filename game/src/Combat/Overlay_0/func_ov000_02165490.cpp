#include <globaldefs.h>
#include "Combat/Main/BattleActionData.h"
#include "Grotto/Main/DetailedTreasureMapData.h"
extern unsigned char g_fileScratchSpace[0x30000] __attribute__((aligned(4)));
#include "Filesystem/BackgroundLoader.h"
#include "Filesystem/FileIO.h"
#include "Filesystem/GPC.h"
#include "GameState/GameState.h"
#include "Memory/SafeAllocator.h"
#include "Resource/GameResources.h"
#include "World/ZoneTerrain.h"
#include "World/Zone3D.h"
#include "World/Zone3DTypes.h"



struct Struct_02001a40 {
    int unknown_0_[3];
};

struct Struct_ov000_02165490_2 {
    unsigned short maxHP_0_;
    unsigned short maxMP_2_;
    unsigned short attack_4_;
    unsigned short defense_6_;
    unsigned short agility_8_;
    char unknown_a_[6];
    char unknown_10_[0x18];
};

struct Struct_ov000_02165490_11 {
    unsigned short unknown_0_;
    unsigned char dropRateIndex_2_;
    unsigned char dropRateIndex_3_;
    char unknown_4_[4];
    int rewardExp_8_;
    short rewardGold_c_;
    char unknown_e_[2];
    unsigned int unknown_10_0_ : 3;
    unsigned int actionChoiceTiming_10_3_ : 2;
    unsigned int actionSelectorIndex_10_5_ : 3;
    unsigned int extraActionPattern_11_0_ : 3;
    unsigned int unknown_11_3_ : 2;
    unsigned int evasionClass_11_5_ : 3;
    unsigned int blockClass_12_0_ : 3;
    unsigned int unknown_12_3_ : 1;
    unsigned int limitedActionMask_12_4_ : 6;
    char unknown_14_[4];
    short actionIds_18_[6];
    char unknown_24_[6];
    unsigned short modelSizeKB_2a_;
    char unknown_2c_[0x30];
    Struct_ov000_02165490_2 stats_5c_;
};


struct Struct_ov000_02165490 {
    unsigned short monsterId_0_;
    unsigned short maxHP_2_;
    unsigned short maxMP_4_;
    unsigned short agility_6_;
    unsigned short attack_8_;
    unsigned short defense_a_;
    unsigned int actionSelectorIndex_c_0_ : 3;
    unsigned int limitedActionMask_c_3_ : 6;
    unsigned int extraActionPattern_d_1_ : 3;
    unsigned int unknown_d_4_ : 2;
    unsigned int evasionClass_d_6_ : 3;
    unsigned int blockClass_e_1_ : 3;
    unsigned int actionChoiceTiming_e_4_ : 2;
    unsigned int padding_e_6_ : 10;
    char susceptibility_10_[0x18];
    int rewardExp_28_;
    int rewardGold_2c_;
    unsigned char dropRateIndex_30_;
    unsigned char dropRateIndex_31_;
    short actionIds_32_[6];
};

struct Struct_ov000_02165490_3 {
    unsigned short monsterId_0_;
    char unknown_2_[8];
    unsigned char enemyCount_a_0_ : 4;
    unsigned char aliveEnemyCount_a_4_ : 4;
    char unknown_b_[13];
};

struct Struct_ov000_02165490_4 {
    unsigned char nextNameSuffix_0_;
    unsigned char enemyCount_1_;
    unsigned short monsterId_2_;
    int usedNameSuffixes_4_;
};

struct Struct_ov000_02165490_5 {
    unsigned char enemyCount_0_;
    unsigned char aliveEnemyCount_1_0_ : 4;
    unsigned char enemyGroupCount_1_4_ : 2;
    unsigned char monsterKindCount_1_6_ : 2;
    unsigned short leadMonsterId_2_;
    Struct_ov000_02165490_3 enemyGroups_4_[3];
    Struct_ov000_02165490_4 monsterKinds_4c_[4];
};

struct Struct_ov000_02165490_6 {
    char unknown_0_[0x400];
    Struct_02001a40 table_400_;
};

struct Struct_ov000_02165490_8 {
    int monsterIds_0_[2];
};

struct Struct_ov000_02165490_9 {
    char unknown_0_[0x2a];
    signed char ownerObjectIndex_2a_;
    char unknown_2b_[0x678 - 0x2b];
    Struct_02001a40 unknown_678_;
    Struct_02001a40 monsterBattleDataTable_684_;
};

struct Struct_ov000_02165490_14 {
    char unknown_0_[0x81b0];
    Struct_ov000_02165490_5 unknown_81b0_;
};

struct Struct_ov000_02165490_10 {
    char unknown_0_[0x44];
    SafeAllocator enemyAllocator_44_;
    char unknown_58_[0x258 - sizeof(SafeAllocator)];
    Struct_ov000_02165490_14* pBattle_29c_;
    Struct_ov000_02165490_9* pBattleSetup_2a0_;
};


extern "C" int* func_0202ae18(GameResources*);
extern "C" int func_ov000_0215ed34(Struct_ov000_02165490_14* arg0, short* arg1, int arg2);
extern "C" void ClearMonsterBattleDataTable_020709d8(void*);
extern "C" void BuildMonsterBattleDataTable_02070b6c(void*, void*, void*, unsigned int, short*, short);
extern "C" Struct_ov000_02165490_11* FindMonsterBattleData_02070fd0(void*, int);
extern "C" char* GetActionTables_020797dc();
extern "C" BattleActionData* FindActionData_02079e2c(char*, int);
extern "C" int func_ov000_0215fb54(Struct_ov000_02165490_14*, int, int*);
extern "C" int IsScriptedBattle_020a3694(void*);
extern "C" void func_ov000_02165f90(void*, void*);
extern "C" void* memcpy(void*, const void*, unsigned int);
extern "C" void* memset(void*, int, unsigned int);
extern "C" int func_ov000_02167484(short*, int);
extern "C" char* GetActiveZones_02027ca4();
extern "C" char* FindActiveZone_02028bd0(char*, int);
extern "C" Struct_ov000_02165490* func_020a939c(char*, int);
extern "C" int func_020a93d0(char*);
extern "C" void ClearMonsterTable_0206efc4(void*);
extern "C" void func_0206f230(void*, void*, void*, unsigned int, short*, short, int, int);
extern "C" int func_0201b5d8(int);

extern "C" int GetProtagonistObjectIndex_020100a8(void*);
extern "C" void func_ov000_0215ed8c(Struct_ov000_02165490_14*);
extern "C" void SetBattleSceneFlags_ov000_02160fa8(void*, int);
extern "C" int IsLocalWirelessOn_0202b7d8(int*);
extern "C" void SendBattleState_ov017_021cdf80(Struct_ov000_02165490_14*, int);
extern "C" void InitGPCReadPair_02079a3c(void*);
extern "C" unsigned int LoadEnemyModelArchiveHeader_ov000_02166008(void*, void*, int);
extern "C" void LoadEnemyModel_ov000_02166070(void*, void*, int, int, int, unsigned int);

static inline char* inline_ov000_02165490(Struct_ov000_02165490_2* arg0) {
    SDK_NULL_ASSERT(arg0);
    return arg0->unknown_10_;
}

static inline char* inline_ov000_02165490_2(Struct_ov000_02165490* arg0) {
    SDK_NULL_ASSERT(arg0);
    return arg0->susceptibility_10_;
}

static inline Struct_ov000_02165490_5* inline_ov000_02165490_3(Struct_ov000_02165490_14* arg0) {
    SDK_NULL_ASSERT(arg0);
    return &arg0->unknown_81b0_;
}

struct Struct_ov000_02165490_12 {
    char unknown_0_[0x50];
};

extern char gMonsterBattleDataPath_ov000_021839ee[];
extern int data_ov000_02183070[4][4];
extern char gMonsterDataPath_ov000_02183a07[];
extern char gMonsterDataFileName_ov000_02183a1d[];

extern const int data_ov000_02183010[1] = {1};
extern const unsigned char data_ov000_02183014[4] = {0, 1, 2, 3};
extern const short data_ov000_02183018[4] = {0x129, 0x126, 0x127, 0x128};

// USA: LoadBattleMonsters_ov000_02165490
extern "C" ARM void LoadBattleMonsters_ov000_02165490(Struct_ov000_02165490_10* battleScene) {
    GPCReadPair reader;
    int actionIds[18];
    short monsterIds[8];
    Struct_ov000_02165490_3 savedGroup;
    unsigned int fileSize;
    short modelMonsterIds[4];
    Struct_ov000_02165490_8 calledMonsterIds;
    short encounterMonsterIds[4];
    int monsterCount;
    int modelMonsterCount;

    char* battleSetupBytes;
    Struct_ov000_02165490_6* monsterTableView;
    GameState* gameState;
    int* wireless;
    Struct_ov000_02165490_6* battleDataTableView;
    Struct_ov000_02165490_9* battleSetup;

    gameState = GameState::GetInstance();
    wireless = func_0202ae18(GetGameResources());
    battleSetup = battleScene->pBattleSetup_2a0_;
    monsterTableView = (Struct_ov000_02165490_6*)((char*)battleSetup + 0x278);
    battleDataTableView = (Struct_ov000_02165490_6*)((char*)battleSetup + 0x284);

    monsterCount = func_ov000_0215ed34(battleScene->pBattle_29c_, monsterIds, 3);
    BackgroundLoader::AddLockGlobal();
    if (LoadFileIntoMemory(gMonsterBattleDataPath_ov000_021839ee, g_fileScratchSpace, &fileSize)) {
        ClearMonsterBattleDataTable_020709d8(&battleDataTableView->table_400_);
        BuildMonsterBattleDataTable_02070b6c(&battleDataTableView->table_400_, &battleScene->enemyAllocator_44_, g_fileScratchSpace, fileSize, monsterIds, monsterCount);

        {
            Struct_ov000_02165490_14* battle = battleScene->pBattle_29c_;
            modelMonsterCount = 0;
            battleSetupBytes = (char*)battleScene->pBattleSetup_2a0_;
            int calledMonsterCount = 0;
            int encounterMonsterCount = func_ov000_0215ed34(battle, encounterMonsterIds, 3);
            int modelIndex;
            for (int i = 0; i < encounterMonsterCount; i++) {
                for (modelIndex = 0; modelIndex < modelMonsterCount; modelIndex++) {
                    if (encounterMonsterIds[i] == modelMonsterIds[modelIndex]) break;
                }
                if (modelIndex == modelMonsterCount) {
                    modelMonsterIds[modelMonsterCount++] = encounterMonsterIds[i];
                }
            }

            int actionIdCount = 0;
            for (int i = 0; i < modelMonsterCount; i++) {
                int monsterOrActionId = modelMonsterIds[i];
                Struct_ov000_02165490_11* battleData = FindMonsterBattleData_02070fd0(&((Struct_ov000_02165490_9*)battleSetupBytes)->monsterBattleDataTable_684_, monsterOrActionId);
                if (battleData != 0) {
                    int knownActionIndex;
                    for (int j = 0; j < 6; j++) {
                        for (knownActionIndex = 0; knownActionIndex < actionIdCount; knownActionIndex++) {
                            if ((unsigned short)battleData->actionIds_18_[j] == actionIds[knownActionIndex]) break;
                        }
                        if (knownActionIndex == actionIdCount) {
                            monsterOrActionId = (unsigned short)battleData->actionIds_18_[j];
                            int* actionIdSlot = &actionIds[actionIdCount];
                            actionIdCount++;
                            *actionIdSlot = monsterOrActionId;
                        }
                    }
                }
            }

            char* actionTables = GetActionTables_020797dc();
            for (int i = 0; i < actionIdCount; i++) {
                BattleActionData* actionData = FindActionData_02079e2c(actionTables, (short)actionIds[i]);
                if (actionData != 0 && actionData->effectType_18_5_ == 0xc) {
                    static const Struct_ov000_02165490_8 def = {-1, 0};
                    calledMonsterIds = def;
                    int calledMonsterIdCount = func_ov000_0215fb54(battle, actionIds[i], calledMonsterIds.monsterIds_0_);
                    int calledMonsterId;
                    int* calledMonsterIdList;
                    int knownMonsterIndex;
                    int j;
                    for (j = 0; j < calledMonsterIdCount; j++) {
                        calledMonsterIdList = calledMonsterIds.monsterIds_0_;
                        calledMonsterId = calledMonsterIdList[j];
                        if (calledMonsterId > -1) {
                            for (knownMonsterIndex = 0; knownMonsterIndex < modelMonsterCount; knownMonsterIndex++) {
                                short knownMonsterId = modelMonsterIds[knownMonsterIndex];
                                if (knownMonsterId == calledMonsterId) break;
                            }
                            if (knownMonsterIndex == modelMonsterCount) {
                                modelMonsterIds[modelMonsterCount++] = calledMonsterIdList[j];
                                calledMonsterCount++;
                            }
                        }
                    }
                }
            }

            {
                int* extraMonsterRow;
                int (*extraMonsterRows)[4];
                short* modelMonsterIdList;
                int k;
                int j;
                short monsterId;
                int i;
                extraMonsterRows = data_ov000_02183070;
                modelMonsterIdList = modelMonsterIds;
                for (i = 0; i < modelMonsterCount; i++) {
                    monsterId = modelMonsterIdList[i];
                    for (j = 0; j < 4; j++) {
                        if (monsterId == extraMonsterRows[j][0]) {
                            extraMonsterRow = extraMonsterRows[j];
                            for (k = 0; k < extraMonsterRow[1]; k++) {
                                modelMonsterIdList[modelMonsterCount] = extraMonsterRow[k + 2];
                                modelMonsterCount++;
                            }
                        }
                    }
                }
            }
        }

        {
            unsigned short leadMonsterId = inline_ov000_02165490_3(battleScene->pBattle_29c_)->leadMonsterId_2_;
            if (!IsScriptedBattle_020a3694(battleScene->pBattleSetup_2a0_)) {
                for (int i = 0; i < modelMonsterCount; i++) {
                    if (leadMonsterId == modelMonsterIds[i]) {
                        modelMonsterIds[i] = modelMonsterIds[0];
                        modelMonsterIds[0] = leadMonsterId;
                        Struct_ov000_02165490_5* encounter;
                        int leadGroupIndex = -1;
                        encounter = inline_ov000_02165490_3(battleScene->pBattle_29c_);
                        int displacedGroupIndex = -1;
                        for (int j = 0; j < 3; j++) {
                            if (leadMonsterId == encounter->enemyGroups_4_[j].monsterId_0_ && leadGroupIndex == -1) leadGroupIndex = j;
                            if (encounter->enemyGroups_4_[j].monsterId_0_ == modelMonsterIds[i] && displacedGroupIndex == -1) displacedGroupIndex = j;
                        }
                        func_ov000_02165f90(&savedGroup, &encounter->enemyGroups_4_[leadGroupIndex]);
                        func_ov000_02165f90(&encounter->enemyGroups_4_[leadGroupIndex], &encounter->enemyGroups_4_[displacedGroupIndex]);
                        func_ov000_02165f90(&encounter->enemyGroups_4_[displacedGroupIndex], &savedGroup);
                        break;
                    }
                }
            }
        }

        battleScene->enemyAllocator_44_.Reset();
        ClearMonsterBattleDataTable_020709d8(&battleDataTableView->table_400_);
        BuildMonsterBattleDataTable_02070b6c(&battleDataTableView->table_400_, &battleScene->enemyAllocator_44_, g_fileScratchSpace, fileSize, modelMonsterIds, modelMonsterCount);
        memcpy(monsterIds, modelMonsterIds, modelMonsterCount * 2);

        {
            monsterCount = modelMonsterCount;
            battleSetupBytes = (char*)battleScene->pBattleSetup_2a0_ + 0x284;
            unsigned int battleDataFileSize = fileSize;
            Struct_ov000_02165490_11* battleData;
            int hasAddedMonster;
            char* actionTables = GetActionTables_020797dc();
            int j;
            for (int i = 0; i < monsterCount; i++) {
                hasAddedMonster = 0;
                battleData = FindMonsterBattleData_02070fd0(&((Struct_ov000_02165490_6*)battleSetupBytes)->table_400_, monsterIds[i]);
                for (j = 0; j < 6; j++) {
                    BattleActionData* actionData = FindActionData_02079e2c(actionTables, battleData->actionIds_18_[j]);
                    if (actionData != 0 && actionData->effectType_18_5_ == 0x22 && actionData->transformMonsterId_30_ > 0 &&
                        FindMonsterBattleData_02070fd0(&((Struct_ov000_02165490_6*)battleSetupBytes)->table_400_, actionData->transformMonsterId_30_) == 0) {
                        monsterIds[monsterCount++] = actionData->transformMonsterId_30_;
                        hasAddedMonster = 1;
                    }
                }
                if (hasAddedMonster) {
                    battleScene->enemyAllocator_44_.Reset();
                    ClearMonsterBattleDataTable_020709d8(&((Struct_ov000_02165490_6*)battleSetupBytes)->table_400_);
                    BuildMonsterBattleDataTable_02070b6c(&((Struct_ov000_02165490_6*)battleSetupBytes)->table_400_, &battleScene->enemyAllocator_44_, g_fileScratchSpace, battleDataFileSize, monsterIds, monsterCount);
                }
            }
        }

        monsterCount = func_ov000_02167484(monsterIds, monsterCount);
        battleScene->enemyAllocator_44_.Reset();
        ClearMonsterBattleDataTable_020709d8(&battleDataTableView->table_400_);
        BuildMonsterBattleDataTable_02070b6c(&battleDataTableView->table_400_, &battleScene->enemyAllocator_44_, g_fileScratchSpace, fileSize, monsterIds, monsterCount);
    }

    Zone3D* zone = GetZone3D_02012fe4();
    char* activeZone = FindActiveZone_02028bd0(GetActiveZones_02027ca4(), zone->currentZoneID_);
    if (activeZone != 0) {
        for (int i = 0; i < func_020a93d0(activeZone + 0x30c); i++) {
            Struct_ov000_02165490* battleDataOverride = func_020a939c(activeZone + 0x30c, i);
            if (battleDataOverride != 0) {
                Struct_ov000_02165490_11* battleData = FindMonsterBattleData_02070fd0(&battleDataTableView->table_400_, battleDataOverride->monsterId_0_);
                if (battleData != 0) {
                    battleData->stats_5c_.maxHP_0_ = battleDataOverride->maxHP_2_;
                    battleData->stats_5c_.maxMP_2_ = battleDataOverride->maxMP_4_;
                    battleData->stats_5c_.agility_8_ = battleDataOverride->agility_6_;
                    battleData->stats_5c_.attack_4_ = battleDataOverride->attack_8_;
                    battleData->stats_5c_.defense_6_ = battleDataOverride->defense_a_;
                    battleData->actionChoiceTiming_10_3_ = battleDataOverride->actionChoiceTiming_e_4_;
                    battleData->actionSelectorIndex_10_5_ = battleDataOverride->actionSelectorIndex_c_0_;
                    memcpy(battleData->actionIds_18_, battleDataOverride->actionIds_32_, 0xc);
                    battleData->limitedActionMask_12_4_ = battleDataOverride->limitedActionMask_c_3_;
                    battleData->extraActionPattern_11_0_ = battleDataOverride->extraActionPattern_d_1_;
                    battleData->unknown_11_3_ = battleDataOverride->unknown_d_4_;
                    battleData->evasionClass_11_5_ = battleDataOverride->evasionClass_d_6_;
                    battleData->blockClass_12_0_ = battleDataOverride->blockClass_e_1_;
                    memcpy(inline_ov000_02165490(&battleData->stats_5c_), inline_ov000_02165490_2(battleDataOverride), 0x18);
                    battleData->rewardExp_8_ = battleDataOverride->rewardExp_28_;
                    battleData->rewardGold_c_ = battleDataOverride->rewardGold_2c_;
                    battleData->dropRateIndex_2_ = battleDataOverride->dropRateIndex_30_;
                    battleData->dropRateIndex_3_ = battleDataOverride->dropRateIndex_31_;
                }
            }
        }
    }

    void* monsterTableFile = ExtractFileFromGP2((const char*)(gMonsterDataPath_ov000_02183a07), (const char*)(gMonsterDataFileName_ov000_02183a1d), (unsigned int*)(&fileSize));
    if (monsterTableFile != 0) {
        ClearMonsterTable_0206efc4(&monsterTableView->table_400_);
        func_0206f230(&monsterTableView->table_400_, &battleScene->enemyAllocator_44_, monsterTableFile, fileSize, monsterIds, monsterCount, 0, 0);
        unsigned int freeSize = battleScene->enemyAllocator_44_.GetMaxPossibleAllocation();
        int fittingMonsterCount = modelMonsterCount;
        for (int i = 0; i < modelMonsterCount; i++) {
            Struct_ov000_02165490_11* battleData = FindMonsterBattleData_02070fd0(&battleDataTableView->table_400_, modelMonsterIds[i]);
            if (battleData != 0) {
                if (freeSize < (battleData->modelSizeKB_2a_ << 10)) {
                    fittingMonsterCount = i;
                    break;
                }
                freeSize -= battleData->modelSizeKB_2a_ << 10;
                Zone3D* currentZone = GetZone3D_02012fe4();
                if (func_0201b5d8(currentZone->currentZoneID_)) {
                    DetailedTreasureMapData* detailedMapData = currentZone->grotto_.GetDetailedData();
                    if (detailedMapData->mapType_ == 2) {
                        if (IsMonsterIDLegacyBoss(modelMonsterIds[i])) {
                            const DetailedTreasureMapData::LegacyBossMapData* legacyBossMap = &detailedMapData->legacy_;
                            const LegacyBossStats* legacyBossStats = &legacyBossMap->stats_;
                            battleData->stats_5c_.maxHP_0_ = legacyBossStats->maxHP;
                            battleData->stats_5c_.maxMP_2_ = legacyBossStats->maxMP;
                            battleData->stats_5c_.agility_8_ = legacyBossStats->agility;
                            battleData->stats_5c_.attack_4_ = legacyBossStats->attack;
                            battleData->stats_5c_.defense_6_ = legacyBossStats->defense;
                            battleData->rewardExp_8_ = legacyBossStats->rewardExp;
                            battleData->rewardGold_c_ = legacyBossStats->rewardGold;
                        }
                    }
                }
            }
        }

        if (fittingMonsterCount < modelMonsterCount) {
            Struct_ov000_02165490_5* encounter = inline_ov000_02165490_3(battleScene->pBattle_29c_);
            for (int i = fittingMonsterCount; i < modelMonsterCount; i++) {
                short droppedMonsterId = modelMonsterIds[i];
                for (int j = 0; j < encounter->enemyGroupCount_1_4_; j++) {
                    if (droppedMonsterId == encounter->enemyGroups_4_[j].monsterId_0_) {
                        memset(&encounter->enemyGroups_4_[j], 0, 0x18);
                    }
                }
                for (int j = 0; j < encounter->monsterKindCount_1_6_; j++) {
                    if (droppedMonsterId == encounter->monsterKinds_4c_[j].monsterId_2_) {
                        encounter->monsterKinds_4c_[j].monsterId_2_ = 0;
                        encounter->monsterKinds_4c_[j].nextNameSuffix_0_ = 0;
                        encounter->monsterKinds_4c_[j].enemyCount_1_ = 0;
                        encounter->monsterKinds_4c_[j].usedNameSuffixes_4_ = 0;
                    }
                }
            }
            encounter->enemyCount_0_ = 0;
            encounter->aliveEnemyCount_1_0_ = 0;
            encounter->enemyGroupCount_1_4_ = 0;
            encounter->monsterKindCount_1_6_ = 0;
            for (int i = 0; i < 3; i++) {
                if (encounter->enemyGroups_4_[i].monsterId_0_ != 0) {
                    encounter->enemyGroupCount_1_4_++;
                    encounter->enemyCount_0_ += encounter->enemyGroups_4_[i].enemyCount_a_0_;
                    encounter->aliveEnemyCount_1_0_ += encounter->enemyGroups_4_[i].aliveEnemyCount_a_4_;
                }
            }
            for (int i = 0; i < 4; i++) {
                if (encounter->monsterKinds_4c_[i].monsterId_2_ != 0) {
                    encounter->monsterKindCount_1_6_++;
                }
            }
            modelMonsterCount = fittingMonsterCount;
        }

        if (battleScene->pBattleSetup_2a0_->ownerObjectIndex_2a_ == GetProtagonistObjectIndex_020100a8(gameState)) {
            func_ov000_0215ed8c(battleScene->pBattle_29c_);
            SetBattleSceneFlags_ov000_02160fa8(battleScene, 4);
            if (IsLocalWirelessOn_0202b7d8(wireless)) {
                SendBattleState_ov017_021cdf80(battleScene->pBattle_29c_, 0);
            }
        }
    }

    InitGPCReadPair_02079a3c(&reader);
    unsigned int bufferOffset = LoadEnemyModelArchiveHeader_ov000_02166008(battleScene, &reader, 0);
    for (int i = 0; i < modelMonsterCount; i++) {
        LoadEnemyModel_ov000_02166070(battleScene, &reader, i, modelMonsterIds[i], 0, bufferOffset);
    }
    reader.Reset();
    BackgroundLoader::RemoveLockGlobal();
    BackgroundLoader::RemoveLockGlobal();
    reader.Reset();
    ZeroDestroyGPCPointer(&reader.pGPCFile);
}

