#include "host.h"
#include <globaldefs.h>

enum { Enum_ov017_021abba8_340 = 0x154 };

#include "Filesystem/BackgroundLoader.h"
#include "GameState/GameState.h"
#include "Memory/SafeAllocator.h"
#include "Resource/GameResources.h"
#include "NitroSDK/OverlayId.h"
#include "World/Object3D.h"
#include "Resource/Brightness.h"
#include "Graphics/TextureArena.h"





struct Struct_02018300_3;
struct Queue_02038598_5;
struct TextureVRAMArea_0203d028;
struct GameState_02010834;
struct MenuTask_0206f81c_2;
struct Struct_0206f81c_3;
struct Struct_0206f81c_4;
struct Struct_0206f81c_5;
struct Queue_0201bdac_2;
struct QueueNode_0201bdac;

struct Struct_ov017_021abba8_2 {
    unsigned char animName_0_;
    unsigned char unknown_1_[0xf];
    unsigned char animationFlags_10_;
    unsigned char isFixedView_11_0_ : 1;
    unsigned char isViewRelative_11_1_ : 1;
    unsigned char isClipped_11_2_ : 1;
    unsigned char isLoopDisabled_11_3_ : 1;
    unsigned char isLifetimeOverridden_11_4_ : 1;
    unsigned char isKeptAlive_11_5_ : 1;
    unsigned char isWrappedWithShip_11_6_ : 1;
    unsigned char isWrappedWithStarflight_11_7_ : 1;
    short startDelay_12_;
    short parentObjectIndex_14_;
    short parentBoneIndex_16_;
    short lifetime_18_;
    short soundEffectIndex_1a_;
    short soundEffectTime_1c_;
    short unknown_1e_;
    int velocityX_20_;
    int velocityY_24_;
    int velocityZ_28_;
    Vector3i position_2c_;
    int rotationX_38_;
    int rotationY_3c_;
    int rotationZ_40_;
    Vector3i scale_44_;
};

struct Struct_ov017_021abba8 {
    char unknown_0_;
    unsigned char isFinished_1_;
    char unknown_2_[6];
    unsigned char step_8_;
    char unknown_9_;
    short elapsedTicks_a_;
    unsigned char isWholeParty_c_;
    unsigned char memberObjectBits_d_;
    char unknown_e_[2];
    SafeAllocator allocator_10_;
    int loadTaskId_24_;
};

extern "C" void* func_0202ae18(void);
extern "C" void* GetEffectManager_02057924(void);
extern "C" void DisablePlayerControl_020397cc(Struct_02018300_3* object, int standStill);
extern "C" int IsTypeInQueue_02046b60(Queue_02038598_5* queue, int type);
extern "C" void func_ov017_021ac2a8(void* arg0);
extern "C" void RemoveFromQueue_02046a8c(void* queue, void* node);
extern "C" int IsQueueEmpty_02046b08(void** queue);
extern "C" int GetFontLoader_02094a00(void);
extern "C" void CancelFontLoad_02094ab0(int loader);
extern "C" void ReleaseFileTablesForSpace_020a0cc4(unsigned int neededSize);
extern "C" void* AllocateRoundedSize_02012d88(AllocatorUnion* allocator, unsigned int size);
extern "C" int AddEffectResource_02057e6c(void* effectManager, int effectId, SafeAllocator* allocator, void* fileData, unsigned int fileSize, TextureVRAMArea_0203d028* textureVRAMArea);
extern "C" void GetOwnPartyMemberObjectIndices_02010834(GameState_02010834* gameState, int protagonistObjectIndex, int* outMemberObjectIndices, int* outMemberCount);
extern "C" int IsNotLocalWirelessGuest_0202c508(void* wireless);
extern "C" void PlayEffect_02057fb4(void* effectManager, int effectId, void* params);
extern "C" void LoadExtraSoundSet_0205ebc0(void* manager, int soundSetToLoad, int soundSet);
extern "C" void PlayExtraSoundEffect_0205ebfc(void* manager, int soundEffectIndex, int handle);
void SetBrightness(GameResources* resources, int brightness, int duration);
int IsBrightnessTransitionActive(GameResources* resources);
extern "C" void RemoveIdleEventTask_ov017_02197528(void);
extern "C" void EnablePlayerControl_020397c0(void* object);
extern "C" void UnloadExtraSoundSet_0205ebec(void* manager);
extern "C" void* func_0205ec34(void);
extern "C" void SetFlag_0206df6c(void* flagManager, unsigned char* flags, int flagIndex, int isSet);
extern "C" int TestRealmOfTheMightyFlags_02011b50(void* gameState, int flagMask);
extern "C" void ResetMenuTask_ov017_021b2174(unsigned char* node);
extern "C" void SetMenuTaskFileName_ov017_021b2ba0(MenuTask_0206f81c_2* menuTask, char* fileName);
extern "C" void SetMenuTaskSetupFunction_ov017_021b2bd0(void* menuTask, int setupFunction, int overlayId);
extern "C" void SetMenuTaskFadeOutSkipped_ov017_021b2bf4(Struct_0206f81c_3* menuTask, unsigned int isFadeOutSkipped);
extern "C" void SetMenuTaskFieldHideSkipped_ov017_021b2c0c(Struct_0206f81c_4* menuTask, unsigned int isFieldHideSkipped);
extern "C" void SetMenuTaskScreenResetOnClose_ov017_021b2bdc(Struct_0206f81c_5* menuTask, unsigned int isScreenReset);
extern "C" void AppendToQueue_020469b4(Queue_0201bdac_2* queue, QueueNode_0201bdac* node);
extern "C" void func_ov004_021689d8(SafeAllocator* arg0, void* arg1);

extern char data_ov017_021d78da;
extern char gRealmOfTheMightyMenuFileName_ov017_021d78f1;
extern char gSoundEffectManager_02108760;
extern AllocatorUnion gMainHeap_02114e20;

// USA: UpdateEvacTask_ov017_021abba8
extern "C" ARM void UpdateEvacTask_ov017_021abba8(Struct_ov017_021abba8* task, Queue_02038598_5* queue) {
    GameState* gameState = GameState::GetInstance();
    void* wireless = func_0202ae18();
    GameResources* gameResources = GetGameResources();
    GameObject* currentLeader = gameState->GetUnknownGameObject();
    void* effectManager = GetEffectManager_02057924();
    BackgroundLoader* loader = BackgroundLoader::GetInstance();
    int tickCount = gameState->GetTickCount();

    if (task->step_8_ == 0) {
        DisablePlayerControl_020397cc((Struct_02018300_3*)currentLeader, 1);
        if (IsTypeInQueue_02046b60(queue, 0x4e)) {
            task->isFinished_1_ = 1;
            func_ov017_021ac2a8(task);
            if (IsTypeInQueue_02046b60(queue, 3)) {
                RemoveFromQueue_02046a8c(queue, gameResources->unknown_ptr_array_36fc[4]);
            }
        } else if (IsQueueEmpty_02046b08((void**)gameResources->unknown_ptr_array_36fc[1])) {
            SetFlags00(gameResources, 0x10);
            CancelFontLoad_02094ab0(GetFontLoader_02094a00());
            ReleaseFileTablesForSpace_020a0cc4(0x2800);
            task->loadTaskId_24_ = loader->QueueLoadFile(&data_ov017_021d78da, NULL);
            task->step_8_++;
        }
    } else if (task->step_8_ == 1) {
        if (loader->GetTaskStatus(task->loadTaskId_24_) != 0) {
            if (loader->GetDetailedTaskStatus(task->loadTaskId_24_) != 2) {
                loader->RemoveTask(task->loadTaskId_24_);
                task->isFinished_1_ = 1;
            }
            unsigned int fileSize;
            void* loadedFile;
            loader->GetLoadedFileByID(task->loadTaskId_24_, &loadedFile, &fileSize);
            task->allocator_10_.CreateTypeA(AllocateRoundedSize_02012d88(&gMainHeap_02114e20, 0x2800), 0x2800);
            task->allocator_10_.Reset();
            TextureVRAMArea_0203d028* textureVRAMArea = (TextureVRAMArea_0203d028*)(*(char**)((char*)gameState->GetUnknownGameObject() + Enum_ov017_021abba8_340) + 0x568);
            ((TextureArena*)(textureVRAMArea))->Reset();
            void* fileData = task->allocator_10_.Allocate(fileSize);
            host_copy(loadedFile, fileData, fileSize);
            memcpy(fileData, loadedFile, fileSize);
            AddEffectResource_02057e6c(effectManager, 5, &task->allocator_10_, fileData, fileSize, textureVRAMArea);
            loader->RemoveTask(task->loadTaskId_24_);
            task->step_8_++;
        }
    } else if (task->step_8_ == 2) {
        int memberCount = 0;
        int memberObjectIndices[5];
        Struct_ov017_021abba8_2 params[5];
        if (task->isWholeParty_c_ != 0) {
            GetOwnPartyMemberObjectIndices_02010834((GameState_02010834*)gameState, currentLeader->obj3D_.unknown_4_, memberObjectIndices, &memberCount);
            for (int i = 0; i < memberCount; i++) {
                task->memberObjectBits_d_ |= 1 << memberObjectIndices[i];
            }
            if (gameState->GetGameObjectByIndex(0xce) && IsNotLocalWirelessGuest_0202c508(wireless)) {
                memberObjectIndices[memberCount] = 0xce;
                task->memberObjectBits_d_ |= 0x10;
                memberCount++;
            }
        } else {
            for (int i = 0; i < 5; i++) {
                if (task->memberObjectBits_d_ & (1 << i)) {
                    if (i != 4) {
                        memberObjectIndices[memberCount] = i;
                    } else {
                        memberObjectIndices[memberCount] = 0xce;
                    }
                    memberCount++;
                }
            }
        }
        for (int i = 0; i < memberCount; i++) {
            GameObject* member = gameState->GetGameObjectByIndex(memberObjectIndices[i]);
            if (member) {
                params[i].animName_0_ = 0;
                params[i].animationFlags_10_ = 1;
                params[i].startDelay_12_ = 0;
                params[i].parentObjectIndex_14_ = -1;
                params[i].parentBoneIndex_16_ = -1;
                params[i].lifetime_18_ = -1;
                params[i].soundEffectIndex_1a_ = -1;
                params[i].soundEffectTime_1c_ = -0x1000;
                params[i].velocityX_20_ = 0;
                params[i].velocityY_24_ = 0;
                params[i].velocityZ_28_ = 0;
                params[i].position_2c_.x = 0;
                params[i].position_2c_.y = 0;
                params[i].position_2c_.z = 0;
                params[i].rotationX_38_ = 0;
                params[i].rotationY_3c_ = 0;
                params[i].rotationZ_40_ = 0;
                params[i].scale_44_.x = 0x1000;
                params[i].scale_44_.y = 0x1000;
                params[i].scale_44_.z = 0x1000;
                params[i].isFixedView_11_0_ = 0;
                params[i].isViewRelative_11_1_ = 0;
                params[i].isClipped_11_2_ = 1;
                params[i].isLoopDisabled_11_3_ = 0;
                params[i].isLifetimeOverridden_11_4_ = 0;
                params[i].isKeptAlive_11_5_ = 0;
                params[i].isWrappedWithShip_11_6_ = 0;
                params[i].isWrappedWithStarflight_11_7_ = 0;
                params[i].position_2c_ = member->obj3D_.position_;
                params[i].scale_44_ = member->obj3D_.GetScale();
                PlayEffect_02057fb4(effectManager, 5, &params[i]);
            }
        }
        task->step_8_++;
    } else if (task->step_8_ == 3) {
        task->elapsedTicks_a_ += tickCount;
        if (task->elapsedTicks_a_ > 8) {
            LoadExtraSoundSet_0205ebc0(&gSoundEffectManager_02108760, 0xb1, 0xb1);
            PlayExtraSoundEffect_0205ebfc(&gSoundEffectManager_02108760, 0, 0);
            task->step_8_++;
        }
    } else if (task->step_8_ == 4) {
        task->elapsedTicks_a_ += tickCount;
        if (task->elapsedTicks_a_ > 0x32) {
            for (int i = 0; i < 5; i++) {
                if (task->memberObjectBits_d_ & (1 << i)) {
                    GameObject* member = gameState->GetGameObjectByIndex(i != 4 ? i : 0xce);
                    if (member) {
                        member->obj3D_.EnableFlag(1);
                    }
                }
            }
            task->step_8_++;
        }
    } else if (task->step_8_ == 5) {
        task->elapsedTicks_a_ += tickCount;
        if (task->elapsedTicks_a_ > 0x6e) {
            SetBrightness(gameResources, -0x10, 0x1e);
            task->step_8_++;
        }
    } else if (task->step_8_ == 6) {
        task->elapsedTicks_a_ += tickCount;
        if (task->elapsedTicks_a_ > 0xaa && !IsBrightnessTransitionActive(gameResources)) {
            for (int i = 0; i < 5; i++) {
                if (task->memberObjectBits_d_ & (1 << i)) {
                    GameObject* member = gameState->GetGameObjectByIndex(i != 4 ? i : 0xce);
                    if (member) {
                        member->obj3D_.DisableFlag(1);
                    }
                }
            }
            ClearFlags00(gameResources, 0x10);
            RemoveIdleEventTask_ov017_02197528();
            task->isFinished_1_ = 1;
            EnablePlayerControl_020397c0(currentLeader);
            func_ov017_021ac2a8(task);
            UnloadExtraSoundSet_0205ebec(&gSoundEffectManager_02108760);
            if (IsNotLocalWirelessGuest_0202c508(wireless)) {
                unsigned char* flagManager = (unsigned char*)func_0205ec34();
                SetFlag_0206df6c(flagManager, flagManager + 0x8c, 0x113d, 1);
            }
            if (TestRealmOfTheMightyFlags_02011b50(gameState, 1) && task->isWholeParty_c_ != 0) {
                Queue_0201bdac_2* queue;
                unsigned char* menuTask = (unsigned char*)gameResources->unknown_ptr_array_3afc[0x14];
                queue = (Queue_0201bdac_2*)gameResources->unknown_ptr_array_36fc[0];
                ResetMenuTask_ov017_021b2174(menuTask);
                SetMenuTaskFileName_ov017_021b2ba0((MenuTask_0206f81c_2*)menuTask, &gRealmOfTheMightyMenuFileName_ov017_021d78f1);
                SetMenuTaskSetupFunction_ov017_021b2bd0(menuTask, (int)func_ov004_021689d8, OVERLAY_ID(4));
                SetMenuTaskFadeOutSkipped_ov017_021b2bf4((Struct_0206f81c_3*)menuTask, 1);
                SetMenuTaskFieldHideSkipped_ov017_021b2c0c((Struct_0206f81c_4*)menuTask, 1);
                SetMenuTaskScreenResetOnClose_ov017_021b2bdc((Struct_0206f81c_5*)menuTask, 0);
                AppendToQueue_020469b4(queue, (QueueNode_0201bdac*)menuTask);
            }
        }
    }
}
