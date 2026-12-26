#include <globaldefs.h>
#include "Combat/ActorAction.h"
#include <std_library_functions.h>
#include "GameState/GameState.h"
#include "Filesystem/BackgroundLoader.h"
#include "NitroSDK/Memory/AllocatorUnion.h"
#include "Resource/Brightness.h"
#include "Resource/GameResources.h"
#include "NitroSDK/Memory.h"
#include "Graphics/TextureArena.h"
#include "NitroSDK/Cache.h"


struct Struct_02018300_3;
struct GameState_02010834;
struct TextureVRAMArea_0203d028 { unsigned int unknown_0_[28]; };
struct Struct_ov017_021a6c2c_3 { char unknown_0_[0xc40]; TextureVRAMArea_0203d028 effectTextureVRAMArea_c40_; };
struct Struct_02108760_5 { unsigned char unknown_0_[0xd0]; };
struct Struct_ov017_021a6c2c_4 {
    unsigned short currentZoneID_0_;
    char unknown1_2_[0x44 - 2];
    int originX_44_, originZ_48_;
    char unknown_4c_[0x27b4 - 0x4c];
    short starflightStop_27b4_;
    char unknown_27b6_[0x12]; int boardingX_27c8_, boardingZ_27cc_;
};
struct Struct_ov017_021a6c2c_5 {
    Object3D unknown_0_; char unknown_ac_[0xe0 - 0xac]; unsigned char stateFlags_e0_;
};
struct Struct_ov017_021a6c2c_6 {
    unsigned short zoneId_0_; unsigned char isZoneChangePending_2_, unknown_3_, unknown_4_, isDefaultPlacementSkipped_5_, unknown_6_, hasPosition_7_;
    unsigned char unknown_8_, unknown_9_, unknown_a_; signed char unknown_b_; unsigned char hasEntrySound_c_, unknown_d_[3];
    int positionX_10_, positionY_14_, positionZ_18_; short unknown_1c_, lastScriptedBattleId_1e_; int unknown_20_[4];
    char unknown_30_[0x3c]; short unknown_6c_; short unknown_6e_;
};
struct Struct_ov017_021a6c2c {
    unsigned char animName_0_; char unknown_1_[15]; unsigned char animationFlags_10_;
    unsigned char isFixedView_11_0_:1, isViewRelative_11_1_:1, isClipped_11_2_:1, isLoopDisabled_11_3_:1, isLifetimeOverridden_11_4_:1, isKeptAlive_11_5_:1, isWrappedWithShip_11_6_:1, isWrappedWithStarflight_11_7_:1;
    unsigned short startDelay_12_; short parentObjectIndex_14_, parentBoneIndex_16_, lifetime_18_, soundEffectIndex_1a_, soundEffectTime_1c_, unknown_1e_;
    int velocity_20_[3]; Vector3fix position_2c_; int rotation_38_[3]; Vector3fix scale_44_;
};
struct Struct_ov017_021a6c2c_2 {
    unsigned char unknown_0_, isFinished_1_; char unknown_2_[6]; int step_8_, elapsedTicks_c_;
    unsigned char isSkyDestination_10_; char unknown_11_[0x1f]; SafeAllocator allocator_30_; int loadTaskId_44_;
};
extern "C" void* GetEffectManager_02057924();
extern "C" void* func_0202ae18();
extern "C" void* GetMessageWindow_020421a0();
extern "C" Struct_ov017_021a6c2c_4* GetZone3D_02012fe4();
extern "C" void ReleaseFileTablesForSpace_020a0cc4(unsigned int);
extern "C" void func_ov017_021d1cb8();
extern "C" void DisablePlayerControl_020397cc(Struct_02018300_3*, int);
extern "C" void* AllocateRoundedSize_02012d88(AllocatorUnion*, unsigned int);
extern "C" void AddEffectResource_02057e6c(void*, int, SafeAllocator*, void*, unsigned int, TextureVRAMArea_0203d028*);
extern "C" void UnloadExtraSoundSet_0205ebec(void*);
extern "C" void GetOwnPartyMemberObjectIndices_02010834(GameState_02010834*, int, int*, int*);
extern "C" void PlayEffect_02057fb4(void*, int, void*);
extern "C" void LoadExtraSoundSet_0205ebc0(void*, int, int);
extern "C" void PlayExtraSoundEffect_0205ebfc(void*, int, int);
extern "C" int IsOnLadder_02039d7c(char*);
extern "C" void* GetZoneEntry_0200fd0c(GameState*);
extern "C" void func_ov017_021a7280(Struct_ov017_021a6c2c_2*);
extern char gPartyWarpEffectPath_ov017_021d777c[];
extern AllocatorUnion gMainHeap_02114e20;
extern Struct_02108760_5 gSoundEffectManager_02108760;
static inline Struct_ov017_021a6c2c_3* inline_ov017_021a6c2c(GameResources* arg0) {
    return (Struct_ov017_021a6c2c_3*)arg0->unknown_2cc_;
}

// USA: UpdateStarflightBoardingTask_ov017_021a6c2c
extern "C" ARM void UpdateStarflightBoardingTask_ov017_021a6c2c(Struct_ov017_021a6c2c_2* task) {
    GameState* gameState = GameState::GetInstance();
    GameObject* currentLeader = gameState->GetUnknownGameObject();
    GameResources* gameResources = GetGameResources();
    BackgroundLoader* loader = BackgroundLoader::GetInstance();
    void* effectManager = GetEffectManager_02057924();
    func_0202ae18();
    GetMessageWindow_020421a0();
    Struct_ov017_021a6c2c_4* zone = GetZone3D_02012fe4();
    if (task->step_8_ == 0) {
        if (task->isSkyDestination_10_) {
            Vector3fix position = gameState->GetUnknownGameObject()->obj3D_.position_;
            int zoneId = zone->currentZoneID_0_;
            if (zoneId >= 0x4e20 && zoneId <= 0x752f) {
                zone->boardingX_27c8_ = position.x + zone->originX_44_;
                zone->boardingZ_27cc_ = position.z + zone->originZ_48_;
            } else {
                zone->boardingX_27c8_ = zone->originX_44_;
                zone->boardingZ_27cc_ = zone->originZ_48_;
            }
        }
        ReleaseFileTablesForSpace_020a0cc4(0x7000);
        if (zone->currentZoneID_0_ != 0x4e27) {
            if (zone->currentZoneID_0_ == 0x4e42) zone->starflightStop_27b4_ = 4;
        } else zone->starflightStop_27b4_ = 2;
        func_ov017_021d1cb8();
        DisablePlayerControl_020397cc((Struct_02018300_3*)currentLeader, 1);
        task->step_8_++;
    } else if (task->step_8_ == 1) {
        task->loadTaskId_44_ = loader->QueueLoadFile(gPartyWarpEffectPath_ov017_021d777c, 0);
        task->step_8_++;
    } else if (task->step_8_ == 2) {
        if (!loader->GetTaskStatus(task->loadTaskId_44_)) return;
        void* loadedFile; unsigned int fileSize;
        loader->GetLoadedFileByID(task->loadTaskId_44_, &loadedFile, &fileSize);
        task->allocator_30_.CreateTypeA(AllocateRoundedSize_02012d88(&gMainHeap_02114e20, 0x7000), 0x7000);
        task->allocator_30_.Reset();
        TextureVRAMArea_0203d028* textureVRAMArea = &inline_ov017_021a6c2c(gameResources)->effectTextureVRAMArea_c40_;
        ((TextureArena*)(textureVRAMArea))->Reset();
        void* fileData = task->allocator_30_.Allocate(fileSize);
        memcpy(fileData, loadedFile, fileSize);
        CleanInvalidateCacheRange((const void*)(fileData), fileSize);
        AddEffectResource_02057e6c(effectManager, 13, &task->allocator_30_, fileData, fileSize, textureVRAMArea);
        loader->RemoveTask(task->loadTaskId_44_);
        task->loadTaskId_44_ = -1; task->elapsedTicks_c_ = 0; task->step_8_++;
    } else if (task->step_8_ == 3) {
        task->elapsedTicks_c_ += gameState->GetTickCount();
        if (task->elapsedTicks_c_ <= 50) return;
        UnloadExtraSoundSet_0205ebec(&gSoundEffectManager_02108760);
        int memberObjectIndices[4], memberCount;
        GetOwnPartyMemberObjectIndices_02010834((GameState_02010834*)gameState, currentLeader->obj3D_.unknown_4_, memberObjectIndices, &memberCount);
        Struct_ov017_021a6c2c params[4];
        for (int i = 0; i < memberCount; i++) {
            GameObject* member = gameState->GetGameObjectByIndex(memberObjectIndices[i]);
            if (!member) continue;
            params[i].animName_0_ = 0; params[i].animationFlags_10_ = 1; params[i].startDelay_12_ = 0;
            params[i].parentObjectIndex_14_ = -1; params[i].parentBoneIndex_16_ = -1; params[i].lifetime_18_ = -1; params[i].soundEffectIndex_1a_ = -1;
            params[i].soundEffectTime_1c_ = -0x1000;
            params[i].velocity_20_[0] = 0; params[i].velocity_20_[1] = 0; params[i].velocity_20_[2] = 0;
            params[i].position_2c_.x = 0; params[i].position_2c_.y = 0; params[i].position_2c_.z = 0;
            params[i].rotation_38_[0] = 0; params[i].rotation_38_[1] = 0; params[i].rotation_38_[2] = 0;
            params[i].scale_44_.x = 0x1000; params[i].scale_44_.y = 0x1000; params[i].scale_44_.z = 0x1000;
            Struct_ov017_021a6c2c* memberParams = &params[i];
            Vector3fix* memberPosition = &member->obj3D_.position_;
            memberParams->isFixedView_11_0_ = 0; memberParams->isViewRelative_11_1_ = 0; memberParams->isClipped_11_2_ = 1; memberParams->isLoopDisabled_11_3_ = 0;
            memberParams->isLifetimeOverridden_11_4_ = 0; memberParams->isKeptAlive_11_5_ = 0; memberParams->isWrappedWithShip_11_6_ = 0; memberParams->isWrappedWithStarflight_11_7_ = 0;
            memberParams->position_2c_ = *memberPosition;
            memberParams->scale_44_ = member->obj3D_.GetScale();
            PlayEffect_02057fb4(effectManager, 13, memberParams);
        }
        LoadExtraSoundSet_0205ebc0(&gSoundEffectManager_02108760, 0xa2, 0xa2);
        PlayExtraSoundEffect_0205ebfc(&gSoundEffectManager_02108760, 2, 0);
        task->elapsedTicks_c_ = 0; task->step_8_++;
    } else if (task->step_8_ == 4) {
        task->elapsedTicks_c_ += gameState->GetTickCount();
        if (task->elapsedTicks_c_ < 38) return;
        int memberObjectIndices[4], memberCount;
        GetOwnPartyMemberObjectIndices_02010834((GameState_02010834*)gameState, currentLeader->obj3D_.unknown_4_, memberObjectIndices, &memberCount);
        for (int i = 0; i < memberCount; i++) {
            GameObject* member = gameState->GetGameObjectByIndex(memberObjectIndices[i]);
            if (member) member->obj3D_.MakeHidden();
        }
        task->step_8_++;
    } else if (task->step_8_ == 5) {
        task->elapsedTicks_c_ += gameState->GetTickCount();
        if (task->elapsedTicks_c_ < 80) return;
        SetBrightness(gameResources, -16, 30);
        task->step_8_++;
    } else if (task->step_8_ == 6) {
        if (IsBrightnessTransitionActive(gameResources)) return;
        if (IsOnLadder_02039d7c((char*)currentLeader)) {
            LadderAction_02037d10* leaderAction = GetLadderAction_020399a8(currentLeader);
            ResetLadderAction_02038508(leaderAction);
            ((Struct_ov017_021a6c2c_5*)currentLeader)->stateFlags_e0_ &= ~1;
            currentLeader->obj3D_.DisableFlag(0x1180);
            QueueLadderActionPacket_ov017_021d3f00(leaderAction, 0, 1);
        }
        Struct_ov017_021a6c2c_6* zoneEntry = (Struct_ov017_021a6c2c_6*)GetZoneEntry_0200fd0c(gameState);
        VectorizedMemset(zoneEntry, 0, 0x70);
        zoneEntry->unknown_4_ = 1; zoneEntry->unknown_8_ = 1; zoneEntry->unknown_9_ = 1;
        zoneEntry->unknown_b_ = -1;
        zoneEntry->unknown_20_[0] = -1; zoneEntry->unknown_20_[1] = -1;
        zoneEntry->unknown_20_[2] = -1; zoneEntry->unknown_20_[3] = -1;
        zoneEntry->lastScriptedBattleId_1e_ = -1; zoneEntry->hasEntrySound_c_ = 0; zoneEntry->unknown_6c_ = -1;
        zoneEntry->isZoneChangePending_2_ = 1; zoneEntry->hasPosition_7_ = 1; zoneEntry->isDefaultPlacementSkipped_5_ = 1;
        if (task->isSkyDestination_10_) zoneEntry->zoneId_0_ = 0x2774;
        else {
            zoneEntry->zoneId_0_ = 0x1901; zoneEntry->positionX_10_ = 0x14cc;
            zoneEntry->positionY_14_ = 0x199; zoneEntry->positionZ_18_ = -0x1000;
        }
        int memberObjectIndices[4], memberCount;
        GetOwnPartyMemberObjectIndices_02010834((GameState_02010834*)gameState, currentLeader->obj3D_.unknown_4_, memberObjectIndices, &memberCount);
        for (int i = 0; i < memberCount; i++) {
            GameObject* member = gameState->GetGameObjectByIndex(memberObjectIndices[i]);
            if (member) member->obj3D_.MakeVisible();
        }
        func_ov017_021a7280(task); task->isFinished_1_ = 1;
    }
}
