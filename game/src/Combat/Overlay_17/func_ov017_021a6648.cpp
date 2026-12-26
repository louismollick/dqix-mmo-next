#include <globaldefs.h>
#include "GameState/GameState.h"
#include "Filesystem/BackgroundLoader.h"
#include "Resource/Brightness.h"
#include "std_library_functions.h"
#include "Graphics/TextureArena.h"
#include "NitroSDK/Cache.h"
#include "NitroSDK/VRAMAllocation.h"


struct Struct_02018300_3;
struct TextureVRAMArea_0203d028 { char unknown_0_[0x70]; };
struct Struct_ov017_021a6648 {
    TextureVRAMArea_0203d028 unknown_0_[0x1c];
    TextureVRAMArea_0203d028 effectTextureVRAMArea_c40_;
};
struct GlobalFlags_02038598_4;
struct TimedMessageQueue_020d7aa0_2;
struct Queue_02038598_5;
struct Struct_ov017_021a6648_2 {
    char unknown_0_; unsigned char isFinished_1_; char unknown_2_[6];
    unsigned char step_8_, elapsedTicks_9_, unknown_a_, unknown_b_, arrivalKind_c_, unknown_d_; short loadTaskId_e_;
    SafeAllocator allocator_10_; int savedTextureImageState_24_[10]; int savedTexturePaletteState_4c_[2];
};
struct Struct_ov017_021a6648_3 {
    char animName_0_[0x10]; unsigned char animationFlags_10_;
    unsigned char isFixedView_11_0_:1, isViewRelative_11_1_:1, isClipped_11_2_:1, isLoopDisabled_11_3_:1, isLifetimeOverridden_11_4_:1, isKeptAlive_11_5_:1, isWrappedWithShip_11_6_:1, isWrappedWithStarflight_11_7_:1;
    short startDelay_12_, parentObjectIndex_14_, parentBoneIndex_16_, lifetime_18_, soundEffectIndex_1a_, soundEffectTime_1c_, unknown_1e_;
    int velocityX_20_, velocityY_24_, velocityZ_28_; Vector3i position_2c_;
    int rotationX_38_, rotationY_3c_, rotationZ_40_; Vector3i scale_44_;
};
extern "C" void* GetEffectManager_02057924();
extern "C" unsigned int* func_020d6c00();
extern "C" void DisablePlayerControl_020397cc(Struct_02018300_3*, int);
extern "C" int IsQueueEmpty_02046b08(void**);
extern "C" void SetGlobalFlags_020466e4(unsigned int*, unsigned int);
extern "C" void ReleaseFileTablesForSpace_020a0cc4(unsigned int);
extern "C" void* AllocateRoundedSize_02012d88(AllocatorUnion*, unsigned int);
extern "C" int AddEffectResource_02057e6c(void*, int, SafeAllocator*, void*, unsigned int, TextureVRAMArea_0203d028*);
extern "C" void PlayEffect_02057fb4(void*, int, void*);
extern "C" void LoadExtraSoundSet_0205ebc0(void*, int, int);
extern "C" void PlayExtraSoundEffect_0205ebfc(void*, int, int);
extern "C" void EnablePlayerControl_020397c0(void*);
extern "C" void UnloadExtraSoundSet_0205ebec(void*);
extern "C" void ClearGlobalFlags_020466f4(GlobalFlags_02038598_4*, unsigned int);
extern "C" void RestartMapDisplay_020dc2d0(int);
extern "C" void func_ov017_0219593c();
extern "C" TimedMessageQueue_020d7aa0_2* GetTimedMessageQueue_020d7a50();
extern "C" void ClearTimedMessageQueue_020d7aa0(TimedMessageQueue_020d7aa0_2*);
extern "C" int IsTypeInQueue_02046b60(Queue_02038598_5*, int);
extern "C" void RemoveFromQueue_02046a8c(Queue_02038598_5*, void*);
extern "C" void func_ov017_021a6b30(Struct_ov017_021a6648_2*);
extern const char* gArrivalEffectPaths_ov017_021d771c[3];
extern AllocatorUnion gMainHeap_02114e20;
extern unsigned char gArrivalEffectTimings_ov017_021d6aa8[9];
extern Vector3i data_ov017_021d6ab4;
extern char gArrivalEffectAnimationName_ov017_021d7778[], data_ov017_021d777a[];
extern char gSoundEffectManager_02108760;
extern unsigned char data_ov017_021d6aa9[9], data_ov017_021d6aaa[9];

// USA: UpdateArrivalEffectTask_ov017_021a6648
extern "C" ARM void UpdateArrivalEffectTask_ov017_021a6648(Struct_ov017_021a6648_2* task, Queue_02038598_5* queue) {
    GameState* gameState = GameState::GetInstance();
    GameObject* currentLeader = gameState->GetUnknownGameObject();
    GameResources* gameResources = GetGameResources();
    BackgroundLoader* loader = BackgroundLoader::GetInstance();
    void* effectManager = GetEffectManager_02057924();
    unsigned int* globalFlags = func_020d6c00();
    if (task->step_8_ == 0) {
        currentLeader->obj3D_.MakeHidden();
        DisablePlayerControl_020397cc((Struct_02018300_3*)currentLeader, 1);
        if (!IsQueueEmpty_02046b08((void**)gameResources->unknown_ptr_array_36fc[1])) return;
        SetFlags00(gameResources, 0x10);
        SetGlobalFlags_020466e4(globalFlags, 1);
        ReleaseFileTablesForSpace_020a0cc4(0x7000);
        task->loadTaskId_e_ = loader->QueueLoadFile(gArrivalEffectPaths_ov017_021d771c[task->arrivalKind_c_], 0);
        task->step_8_++;
    } else if (task->step_8_ == 1) {
        if (!loader->GetTaskStatus(task->loadTaskId_e_)) return;
        void* loadedFile;
        unsigned int fileSize;
        loader->GetLoadedFileByID(task->loadTaskId_e_, &loadedFile, &fileSize);
        task->allocator_10_.CreateTypeA(AllocateRoundedSize_02012d88(&gMainHeap_02114e20, 0x7000), 0x7000);
        task->allocator_10_.Reset();
        Struct_ov017_021a6648* textureVRAMAreas = (Struct_ov017_021a6648*)gameResources->unknown_2cc_;
        TextureVRAMArea_0203d028* textureVRAMArea = &textureVRAMAreas->effectTextureVRAMArea_c40_;
        ((TextureArena*)(textureVRAMArea))->Reset();
        SaveTextureImageAllocationState((unsigned int*)(task->savedTextureImageState_24_));
        SaveTexturePaletteAllocationState((unsigned int*)(task->savedTexturePaletteState_4c_));
        void* fileData = task->allocator_10_.Allocate(fileSize);
        memcpy(fileData, loadedFile, fileSize);
        CleanInvalidateCacheRange((const void*)(fileData), fileSize);
        AddEffectResource_02057e6c(effectManager, 0xc, &task->allocator_10_, fileData, fileSize, textureVRAMArea);
        task->step_8_++;
    } else if (task->step_8_ == 2) {
        SetMainBrightness(gameResources, 0, 0x1e);
        task->elapsedTicks_9_ = 0;
        task->step_8_++;
    } else if (task->step_8_ == 3) {
        task->elapsedTicks_9_ += gameState->GetTickCount();
        if (task->elapsedTicks_9_ <= gArrivalEffectTimings_ov017_021d6aa8[task->arrivalKind_c_ * 3]) return;
        loader->RemoveTask(task->loadTaskId_e_);
        task->loadTaskId_e_ = -1;
        Vector3i effectScale = data_ov017_021d6ab4;
        Struct_ov017_021a6648_3 params;
        params.animName_0_[0] = 0;
        params.animationFlags_10_ = 1;
        params.startDelay_12_ = 0;
        params.parentObjectIndex_14_ = -1; params.parentBoneIndex_16_ = -1; params.lifetime_18_ = -1; params.soundEffectIndex_1a_ = -1;
        params.soundEffectTime_1c_ = -0x1000;
        params.velocityX_20_ = 0; params.velocityY_24_ = 0; params.velocityZ_28_ = 0;
        params.position_2c_.x = 0; params.position_2c_.y = 0; params.position_2c_.z = 0;
        params.rotationX_38_ = 0; params.rotationY_3c_ = 0; params.rotationZ_40_ = 0;
        params.scale_44_.x = 0x1000; params.scale_44_.y = 0x1000; params.scale_44_.z = 0x1000;
        params.isFixedView_11_0_ = 0; params.isViewRelative_11_1_ = 0; params.isClipped_11_2_ = 1; params.isLoopDisabled_11_3_ = 0;
        params.isLifetimeOverridden_11_4_ = 0; params.isKeptAlive_11_5_ = 0; params.isWrappedWithShip_11_6_ = 0; params.isWrappedWithStarflight_11_7_ = 0;
        if (task->arrivalKind_c_ == 2) sprintf(params.animName_0_, gArrivalEffectAnimationName_ov017_021d7778);
        else sprintf(params.animName_0_, data_ov017_021d777a);
        params.position_2c_ = currentLeader->obj3D_.position_;
        params.scale_44_ = effectScale;
        params.animationFlags_10_ = 1;
        PlayEffect_02057fb4(effectManager, 0xc, &params);
        if (task->arrivalKind_c_ == 2) {
            LoadExtraSoundSet_0205ebc0(&gSoundEffectManager_02108760, 0xa3, 0xa3);
            PlayExtraSoundEffect_0205ebfc(&gSoundEffectManager_02108760, 5, 0);
        } else {
            LoadExtraSoundSet_0205ebc0(&gSoundEffectManager_02108760, 0xb2, 0xb2);
            PlayExtraSoundEffect_0205ebfc(&gSoundEffectManager_02108760, 2, 0);
        }
        task->elapsedTicks_9_ = 0;
        task->step_8_++;
    } else if (task->step_8_ == 4) {
        task->elapsedTicks_9_ += gameState->GetTickCount();
        if (task->elapsedTicks_9_ < data_ov017_021d6aa9[task->arrivalKind_c_ * 3]) return;
        currentLeader->obj3D_.MakeVisible();
        task->step_8_++;
    } else if (task->step_8_ == 5) {
        task->elapsedTicks_9_ += gameState->GetTickCount();
        if (task->elapsedTicks_9_ < data_ov017_021d6aaa[task->arrivalKind_c_ * 3]) return;
        EnablePlayerControl_020397c0(currentLeader);
        UnloadExtraSoundSet_0205ebec(&gSoundEffectManager_02108760);
        ClearFlags00(gameResources, 0x10);
        ClearGlobalFlags_020466f4((GlobalFlags_02038598_4*)globalFlags, 1);
        RestartMapDisplay_020dc2d0(0);
        if (task->unknown_a_) {
            func_ov017_0219593c();
            ClearTimedMessageQueue_020d7aa0(GetTimedMessageQueue_020d7a50());
        }
        if (!task->unknown_b_ && IsTypeInQueue_02046b60(queue, 0xa)) {
            RemoveFromQueue_02046a8c(queue, gameResources->unknown_ptr_3718);
            ClearFlags00(gameResources, 0x800);
        }
        if (!task->unknown_b_ && IsTypeInQueue_02046b60(queue, 0x40)) RemoveFromQueue_02046a8c(queue, gameResources->unknown_ptr_array_3afc[0x27]);
        func_ov017_021a6b30(task);
        task->isFinished_1_ = 1;
    }
}
