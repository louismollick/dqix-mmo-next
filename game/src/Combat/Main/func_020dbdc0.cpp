#include <globaldefs.h>
#include <std_library_functions.h>
#include "Filesystem/BackgroundLoader.h"
#include "Memory/SafeAllocator.h"
#include "Graphics/TextureArena.h"

struct EffectResource_02057de0 {
    unsigned char unknown_0_[0x1ec];
    struct EffectResource_02057de0* pNext_1ec_;
};

struct EffectManager_02057de0_2 {
    struct EffectResource_02057de0* pEffectResources_0_;
    int unknown_4_;
};

extern "C" int LoadEffectResource_02057de0(EffectManager_02057de0_2* effectManager, int effectId, SafeAllocator* allocator, int fileData, int fileSize);
extern "C" int CollectEffectSlotsByEffectId_02058680(char* effectManager, int effectId, void** outSlots, int maxCount);

struct Struct_020dbdc0;
extern "C" void func_020dbf70(struct Struct_020dbdc0* arg0);

extern "C" int GetEffectManager_02057924(void);

struct EffectLoader_020dbd9c {
    SafeAllocator* unknown_0_;
    char* unknown_4_;
    int effectId_8_;
    int loadTaskId_c_;
    int loadState_10_;
    unsigned char isPlaying_14_;
};

// USA: UpdateEffectLoader_020dbdc0
extern "C" ARM void UpdateEffectLoader_020dbdc0(EffectLoader_020dbd9c* effectLoader) {
    if (effectLoader->loadTaskId_c_ >= 0) {
        BackgroundLoader* backgroundLoader = BackgroundLoader::GetInstance();
        if (backgroundLoader->GetTaskStatus(effectLoader->loadTaskId_c_) != 0) {
            EffectManager_02057de0_2* effectManager = (EffectManager_02057de0_2*)GetEffectManager_02057924();
            void* loadedFileData = NULL;
            unsigned int fileSize = 0;
            backgroundLoader->GetLoadedFileByID(effectLoader->loadTaskId_c_, &loadedFileData, &fileSize);
            void* fileData = effectLoader->unknown_0_->Allocate(fileSize);
            if (fileData == NULL) {
                func_020dbf70((struct Struct_020dbdc0*)effectLoader);
                return;
            }
            memcpy(fileData, loadedFileData, fileSize);
            ((TextureArena*)(effectLoader->unknown_4_))->Restore();
            LoadEffectResource_02057de0(effectManager, effectLoader->effectId_8_, effectLoader->unknown_0_, (int)fileData, (int)fileSize);
            ((TextureArena*)(effectLoader->unknown_4_))->Save();
            func_020dbf70((struct Struct_020dbdc0*)effectLoader);
            effectLoader->loadState_10_ = 2;
        }
    }
    if (effectLoader->isPlaying_14_ != 0) {
        char* effectManager = (char*)GetEffectManager_02057924();
        if (effectManager != NULL) {
            int slotCount = CollectEffectSlotsByEffectId_02058680(effectManager, effectLoader->effectId_8_, NULL, 0);
            if (slotCount <= 0) {
                effectLoader->isPlaying_14_ = 0;
            }
        }
    }
}
