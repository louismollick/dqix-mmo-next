#include "host.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "Resource/GameResources.h"
#include "Filesystem/BackgroundLoader.h"
#include "NitroSDK/Memory/AllocatorUnion.h"
#include "std_library_functions.h"
#include "Resource/Brightness.h"
#include "Graphics/TextureArena.h"

struct Struct_02018300_3; struct Queue_02038598_5; struct TextureVRAMArea_0203d028; struct GameState_02010834; struct Queue_0201bdac_2; struct QueueNode_0201bdac;
struct Struct_ov017_021be468_5 {
    unsigned char unknown_0_,isFinished_1_; char unknown_2_[6]; int step_8_,updateCount_c_; Vector3i arrivalPosition_10_; int entranceZoneId_1c_,loadTaskId_20_;
    SafeAllocator allocator_24_; unsigned char memberObjectMask_38_,hasPendingGrotto_39_; unsigned short pendingEntranceZoneId_3a_; unsigned char pendingDiscoveryStateAndMapTypeAndUnknown_3c_; unsigned char isFollowingMapPending_3d_0_:1,unknown_3d_1_:7; unsigned char pendingQualityOrLegacyBossID_3e_,pendingLegacyBossLevel_3f_; unsigned short pendingSeedOrMinTurns_40_;
    short pendingEntranceX_42_,pendingEntranceY_44_,pendingEntranceZ_46_; unsigned char pendingFloorZoneSetIndex_48_; unsigned char pendingStartingMonsterRank_49_0_:4,pendingEnviron_49_4_:4;
};
struct TextureVRAMArea_0203d028 { unsigned int unknown_0_[10],savedImageState_28_[10],imageAllocation_50_,imageSize_54_,basePaletteState_58_[2],savedPaletteState_60_[2]; };
struct Struct_ov017_021be468_6 { char unknown_0_[0x568]; TextureVRAMArea_0203d028 textureVRAMArea_568_; };
struct Struct_ov017_021be468_7 {
    char unknown_0_[0x154];
    Struct_ov017_021be468_6* pModelMemory_154_;
};
struct Struct_ov017_021be468 { unsigned char isFixedView_0_0_:1,isViewRelative_0_1_:1,isClipped_0_2_:1,isLoopDisabled_0_3_:1,isLifetimeOverridden_0_4_:1,isKeptAlive_0_5_:1,isWrappedWithShip_0_6_:1,isWrappedWithStarflight_0_7_:1; };
struct Struct_ov017_021be468_2 {
    unsigned char animName_0_; char unknown_1_[15]; unsigned char animationFlags_10_; Struct_ov017_021be468 flags_11_; unsigned short startDelay_12_;
    short parentObjectIndex_14_,parentBoneIndex_16_,lifetime_18_,soundEffectIndex_1a_,soundEffectTime_1c_; char unknown_1e_[2]; int velocityX_20_,velocityY_24_,velocityZ_28_; Vector3i position_2c_,rotation_38_,scale_44_;
};
struct Struct_ov017_021be468_3 { unsigned short zoneId_0_; char unknown_2_[2]; unsigned char unknown_4_; char unknown_5_[2]; unsigned char hasPosition_7_,unknown_8_,unknown_9_,unknown_a_; signed char unknown_b_; unsigned char hasEntrySound_c_; char unknown_d_[3]; Vector3i position_10_; unsigned short rotationY_1c_; short lastScriptedBattleId_1e_; int eventId_20_,arrivalEventId_24_,scriptedBattleId_28_,battleZoneId_2c_; char unknown_30_[0x6c-0x30]; short unknown_6c_; char unknown_6e_[2]; };
struct Struct_ov017_021be468_4 {
    unsigned char isFollowingMap_0_,isTreasureMapShown_1_; char unknown_2_[3]; unsigned char activeEnviron_5_,activeStartingMonsterRank_6_,unknown_7_,floorZoneSetIndex_8_;
    char unknown_9_[3]; int entranceZoneId_c_; Vector3i entrancePosition_10_;
    char unknown1_1c_[0x6c-0x1c];
    unsigned char discoveryStateAndMapTypeAndUnknown_6c_; char unknown_6d_[0x83-0x6d];
    unsigned char qualityOrLegacyBossID_83_,legacyBossLevel_84_,unknown_85_; unsigned short seedOrMinTurns_86_;
};
extern AllocatorUnion gMainHeap_02114e20; extern char data_ov017_021d7e80[]; extern char gSoundEffectManager_02108760[];
extern "C" void func_0202ae18(); extern "C" void* GetEffectManager_02057924(); extern "C" unsigned char* GetZone3D_02012fe4();
extern "C" void DisablePlayerControl_020397cc(Struct_02018300_3*,int); extern "C" void SetZoneFlag_0201bf98(unsigned char*,int,int);
extern "C" int IsTypeInQueue_02046b60(Queue_02038598_5*,int); extern "C" void func_02046b8c(void*,int); extern "C" void RemoveFromQueue_02046a8c(void*,void*);
extern "C" void func_ov017_021d2738(unsigned char,unsigned char); extern "C" int IsQueueEmpty_02046b08(void**); 
extern "C" void* GetFontLoader_02094a00(); extern "C" void CancelFontLoad_02094ab0(void*); extern "C" void ReleaseFileTablesForSpace_020a0cc4(unsigned int);
extern "C" void* AllocateRoundedSize_02012d88(AllocatorUnion*,unsigned int);
extern "C" void AddEffectResource_02057e6c(void*,int,SafeAllocator*,void*,unsigned int,TextureVRAMArea_0203d028*);
int IsMainBrightnessTransitionActive(GameResources*); extern "C" void GetOwnPartyMemberObjectIndices_02010834(GameState_02010834*,int,int*,int*);
extern "C" void PlayEffect_02057fb4(void*,int,void*); extern "C" void LoadExtraSoundSet_0205ebc0(void*,int,int); extern "C" void PlayExtraSoundEffect_0205ebfc(void*,int,int);
void SetBrightness(GameResources*,int,int);  extern "C" void RemoveIdleEventTask_ov017_02197528();
extern "C" Struct_ov017_021be468_3* GetZoneEntry_0200fd0c(GameState*); extern "C" void VectorizedMemset(void*,int,int);
extern "C" void ResetZoneLoadTask_ov017_0219e310(unsigned char*,int); extern "C" void AppendToQueue_020469b4(Queue_0201bdac_2*,QueueNode_0201bdac*);
extern "C" void EnablePlayerControl_020397c0(void*); extern "C" void func_ov017_021beb48(Struct_ov017_021be468_5*); extern "C" void UnloadExtraSoundSet_0205ebec(void*);

// USA: UpdateGuestGrottoExitTask_ov017_021be468
extern "C" ARM void UpdateGuestGrottoExitTask_ov017_021be468(Struct_ov017_021be468_5* task,Queue_02038598_5* queue) {
    GameState* gameState=GameState::GetInstance(); func_0202ae18();
    GameResources* gameResources=GetGameResources();
    GameObject* currentLeader=gameState->GetUnknownGameObject();
    void* effectManager=GetEffectManager_02057924(); BackgroundLoader* loader=BackgroundLoader::GetInstance(); unsigned char* zone=GetZone3D_02012fe4();
    if(task->step_8_==0) {
        DisablePlayerControl_020397cc((Struct_02018300_3*)currentLeader,1); SetZoneFlag_0201bf98(zone,1,0);
        if(IsTypeInQueue_02046b60(queue,3)) func_02046b8c(queue,3);
        else {
            if(IsTypeInQueue_02046b60(queue,0x34)) RemoveFromQueue_02046a8c(queue,gameResources->unknown_ptr_array_3afc[28]);
            if(IsTypeInQueue_02046b60(queue,0x2e)) { RemoveFromQueue_02046a8c(queue,gameResources->unknown_ptr_array_3afc[21]); func_ov017_021d2738((unsigned char)currentLeader->obj3D_.unknown_4_,0); }
            if(IsQueueEmpty_02046b08((void**)gameResources->unknown_ptr_array_36fc[1])) {
                SetFlags00(gameResources, 0x10); CancelFontLoad_02094ab0(GetFontLoader_02094a00()); ReleaseFileTablesForSpace_020a0cc4(0x2800);
                task->loadTaskId_20_=loader->QueueLoadFile(data_ov017_021d7e80,0); task->step_8_++;
            }
        }
    } else if(task->step_8_==1) {
        if(loader->GetTaskStatus(task->loadTaskId_20_)!=0) {
            if(loader->GetDetailedTaskStatus(task->loadTaskId_20_)!=2) { loader->RemoveTask(task->loadTaskId_20_); task->isFinished_1_=1; }
            {
                unsigned int fileSize; void* loadedFileData; loader->GetLoadedFileByID(task->loadTaskId_20_,&loadedFileData,&fileSize);
                task->allocator_24_.CreateTypeA(AllocateRoundedSize_02012d88(&gMainHeap_02114e20,0x2800),0x2800); task->allocator_24_.Reset();
                TextureVRAMArea_0203d028* textureVRAMArea=&((Struct_ov017_021be468_7*)gameState->GetUnknownGameObject())->pModelMemory_154_->textureVRAMArea_568_;
                ((TextureArena*)(textureVRAMArea))->Reset();
                void* fileData = task->allocator_24_.Allocate(fileSize);
                host_copy(loadedFileData, fileData, fileSize);
                memcpy(fileData, loadedFileData, fileSize);
                AddEffectResource_02057e6c(effectManager,5,&task->allocator_24_,fileData,fileSize,textureVRAMArea); loader->RemoveTask(task->loadTaskId_20_); task->step_8_++;
            }
        }
    } else if(task->step_8_==2) {
        if(!IsMainBrightnessTransitionActive(gameResources)) {
            int memberObjectIndices[5],memberCount=0; GetOwnPartyMemberObjectIndices_02010834((GameState_02010834*)gameState,currentLeader->obj3D_.unknown_4_,memberObjectIndices,&memberCount);
            for(int i=0;i<memberCount;i++) task->memberObjectMask_38_|=1<<memberObjectIndices[i];
            Struct_ov017_021be468_2 effectParams[5];
            for(int i=0;i<memberCount;i++) {
                GameObject* partyMember=gameState->GetGameObjectByIndex(memberObjectIndices[i]); if(partyMember==NULL) continue;
                effectParams[i].animName_0_=0; effectParams[i].animationFlags_10_=1; effectParams[i].startDelay_12_=0;
                effectParams[i].parentObjectIndex_14_=-1; effectParams[i].parentBoneIndex_16_=-1; effectParams[i].lifetime_18_=-1; effectParams[i].soundEffectIndex_1a_=-1; effectParams[i].soundEffectTime_1c_=-0x1000;
                effectParams[i].velocityX_20_=0; effectParams[i].velocityY_24_=0; effectParams[i].velocityZ_28_=0;
                effectParams[i].position_2c_.x=0; effectParams[i].position_2c_.y=0; effectParams[i].position_2c_.z=0;
                effectParams[i].rotation_38_.x=0; effectParams[i].rotation_38_.y=0; effectParams[i].rotation_38_.z=0;
                effectParams[i].scale_44_.x=0x1000; effectParams[i].scale_44_.y=0x1000; effectParams[i].scale_44_.z=0x1000;
                Struct_ov017_021be468_2* params=&effectParams[i]; params->flags_11_.isFixedView_0_0_=0; params->flags_11_.isViewRelative_0_1_=0; params->flags_11_.isClipped_0_2_=1; params->flags_11_.isLoopDisabled_0_3_=0; params->flags_11_.isLifetimeOverridden_0_4_=0; params->flags_11_.isKeptAlive_0_5_=0; params->flags_11_.isWrappedWithShip_0_6_=0; params->flags_11_.isWrappedWithStarflight_0_7_=0;
                params->position_2c_=partyMember->obj3D_.position_; params->scale_44_=partyMember->obj3D_.GetScale();
                PlayEffect_02057fb4(effectManager,5,params);
            }
            task->step_8_++;
        }
    } else if(task->step_8_==3) {
        task->updateCount_c_++;
        if(task->updateCount_c_==5) { LoadExtraSoundSet_0205ebc0(gSoundEffectManager_02108760,0xb1,0xb1); PlayExtraSoundEffect_0205ebfc(gSoundEffectManager_02108760,0,0); }
        if(task->updateCount_c_>25) {
            for(int i=0;i<5;i++) if(task->memberObjectMask_38_&(1<<i)) { GameObject* partyMember=gameState->GetGameObjectByIndex(i); if(partyMember!=NULL) partyMember->obj3D_.EnableFlag(1); }
            task->step_8_++;
        }
    } else if(task->step_8_==4) {
        task->updateCount_c_++; if(task->updateCount_c_>55) { SetBrightness(gameResources,-16,30); task->step_8_++; }
    } else if(task->step_8_==5) {
        task->updateCount_c_++;
        if(task->updateCount_c_>85) {
            for(int i=0;i<5;i++) if(task->memberObjectMask_38_&(1<<i)) { GameObject* partyMember=gameState->GetGameObjectByIndex(i); if(partyMember!=NULL) partyMember->obj3D_.DisableFlag(1); }
            ClearFlags00(gameResources, 0x10); RemoveIdleEventTask_ov017_02197528();
            Struct_ov017_021be468_3* zoneEntry=GetZoneEntry_0200fd0c(gameState); VectorizedMemset(zoneEntry,0,0x70);
            zoneEntry->unknown_4_=1; zoneEntry->unknown_8_=1; zoneEntry->unknown_9_=1; zoneEntry->unknown_b_=-1;
            zoneEntry->eventId_20_=-1; zoneEntry->arrivalEventId_24_=-1; zoneEntry->scriptedBattleId_28_=-1; zoneEntry->battleZoneId_2c_=-1; zoneEntry->lastScriptedBattleId_1e_=-1; zoneEntry->hasEntrySound_c_=0; zoneEntry->unknown_6c_=-1;
            zoneEntry->zoneId_0_=task->entranceZoneId_1c_; zoneEntry->hasPosition_7_=1; zoneEntry->rotationY_1c_=0x3244; zoneEntry->position_10_=task->arrivalPosition_10_;
            Queue_0201bdac_2* taskQueue=(Queue_0201bdac_2*)gameResources->unknown_ptr_array_36fc[0]; unsigned char* zoneLoadTask=(unsigned char*)gameResources->unknown_ptr_array_36fc[4];
            ResetZoneLoadTask_ov017_0219e310(zoneLoadTask,0); AppendToQueue_020469b4(taskQueue,(QueueNode_0201bdac*)zoneLoadTask);
            if(task->hasPendingGrotto_39_) {
                Struct_ov017_021be468_4* grotto=(Struct_ov017_021be468_4*)gameState->GetGrottoStruct();
                grotto->entranceZoneId_c_=task->pendingEntranceZoneId_3a_; grotto->discoveryStateAndMapTypeAndUnknown_6c_=task->pendingDiscoveryStateAndMapTypeAndUnknown_3c_;
                int isFollowingMap; if(task->isFollowingMapPending_3d_0_) isFollowingMap=1; else isFollowingMap=0; grotto->isFollowingMap_0_=isFollowingMap;
                grotto->entrancePosition_10_.x=task->pendingEntranceX_42_<<7; grotto->entrancePosition_10_.y=task->pendingEntranceY_44_<<7; grotto->entrancePosition_10_.z=task->pendingEntranceZ_46_<<7;
                grotto->qualityOrLegacyBossID_83_=task->pendingQualityOrLegacyBossID_3e_; grotto->legacyBossLevel_84_=task->pendingLegacyBossLevel_3f_; grotto->seedOrMinTurns_86_=task->pendingSeedOrMinTurns_40_;
                grotto->activeStartingMonsterRank_6_=task->pendingStartingMonsterRank_49_0_; grotto->activeEnviron_5_=task->pendingEnviron_49_4_; grotto->floorZoneSetIndex_8_=task->pendingFloorZoneSetIndex_48_; grotto->isTreasureMapShown_1_=0; task->hasPendingGrotto_39_=0;
            }
            task->isFinished_1_=1; EnablePlayerControl_020397c0(currentLeader); func_ov017_021beb48(task);
            UnloadExtraSoundSet_0205ebec(gSoundEffectManager_02108760);
        }
    }
}
