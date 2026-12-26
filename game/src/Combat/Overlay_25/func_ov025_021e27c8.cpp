#include <globaldefs.h>
#include "std_library_functions.h"
#include "Filesystem/BackgroundLoader.h"
#include "Filesystem/FileIO.h"
#include "World/ZoneObjectResourceLoading.h"
#include "GameState/GameState.h"
#include "Graphics/TextureArena.h"

struct Struct_02000c9c_8;
struct EffectManager_02057de0_2;
struct Struct_ov025_021e267c_2;
struct Struct_ov025_021e27c8;

struct Struct_ov025_021e267c_3 {
    unsigned char unknown_0_;
    unsigned char resourceLevel_1_;
    unsigned short unknown_2_;
    unsigned short unknown_4_;
    struct Struct_ov025_021e267c_3* pNext_8_;
};

struct Struct_ov025_021ef988_3 {
    char unknown1_0_[8];
    int loadedEffectCount_8_;
    char* pBACTState_c_;

};

extern "C" SafeAllocator* GetCurrentAllocator_ov025_021e8a54(char* bactResources);
extern "C" char* func_ov025_021e8a64(char* arg0);
extern "C" EffectManager_02057de0_2* GetEffectManager_02057924(void);
extern "C" unsigned char func_0200fb08(Struct_02000c9c_8* arg0);
extern "C" int ResolveCharaPackPath_ov025_021e24d0(char* path, char* outArchivePath, char* outEntryName);
extern "C" void AddBACTResourceRecord_ov025_021e8bac(Struct_ov025_021e267c_2* bactResources, Struct_ov025_021e267c_3* record);
extern "C" int LoadEffectResource_02057de0(EffectManager_02057de0_2* effectManager, int effectId, SafeAllocator* allocator, int fileData, int fileSize);
extern "C" void RemoveBACTLoadTask_ov025_021eb084(Struct_ov025_021e27c8* arg0, int taskId);
extern "C" void __clear(void* arg0, int arg1);

extern Struct_ov025_021ef988_3 data_ov025_021ef988;

// USA: LoadBACTEffectResource_ov025_021e27c8
extern "C" ARM void LoadBACTEffectResource_ov025_021e27c8(char* path, int effectId) {
    char var0[0x50];
    char var1[0x50];
    char var2[0x50];

    void* var3;
    unsigned int var4;
    BackgroundLoader* var5 = BackgroundLoader::GetInstance();
    GetCurrentAllocator_ov025_021e8a54(data_ov025_021ef988.pBACTState_c_);
    func_ov025_021e8a64(data_ov025_021ef988.pBACTState_c_);
    GetEffectManager_02057924();
    int var6 = func_0200fb08((Struct_02000c9c_8*)GameState::GetInstance());

    var3 = 0;
    __clear(var2, 0x50);
    StringReplaceLanguageTag(path, var2, var6);

    int var7;
    if (ResolveCharaPackPath_ov025_021e24d0(path, var0, var1)) {
        var7 = var5->GetLoadedFileInArchive(var0, var1, &var3, &var4);
    } else {
        var7 = var5->GetLoadedFileByName(var2, &var3, &var4);

    }
    void* var8 = var3;
    if (var8 != 0) {
        unsigned int var9 = var4;
        BackgroundLoader::GetInstance();
        char* var10;
        SafeAllocator* var11;
        void* var12;
        EffectManager_02057de0_2* var13;
        var11 = GetCurrentAllocator_ov025_021e8a54(data_ov025_021ef988.pBACTState_c_);
        var10 = func_ov025_021e8a64(data_ov025_021ef988.pBACTState_c_);
        var13 = GetEffectManager_02057924();
        var12 = var11->Allocate(var9);
        if (var12 != 0) {
            memcpy(var12, var8, var9);
            if (effectId < 0) effectId = data_ov025_021ef988.loadedEffectCount_8_ + 0x64;
            Struct_ov025_021e267c_3* var14 = (Struct_ov025_021e267c_3*)var11->Allocate(0xc);
            if (var14 != 0) {
                var14->unknown_0_ = 1;
                var14->unknown_4_ = effectId;
                AddBACTResourceRecord_ov025_021e8bac((Struct_ov025_021e267c_2*)data_ov025_021ef988.pBACTState_c_, var14);
                ((TextureArena*)(var10))->Restore();
                LoadEffectResource_02057de0(var13, effectId, var11, (int)var12, var9);
                ((TextureArena*)(var10))->Save();
                data_ov025_021ef988.loadedEffectCount_8_++;
            }
        }
    }
    if (var7 >= 0) {
        var5->RemoveTask(var7);
        RemoveBACTLoadTask_ov025_021eb084((Struct_ov025_021e27c8*)data_ov025_021ef988.pBACTState_c_, var7);
    }
}
