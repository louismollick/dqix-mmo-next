#include <globaldefs.h>
#include <GameState/GameState.h>
#include <Filesystem/BackgroundLoader.h>
#include <std_library_functions.h>

struct Struct_ov001_0215b72c { char unknown_0_[8]; };
extern "C" const char* GetScriptValueAsString_ov017_021d612c(Struct_ov001_0215b72c*);
extern "C" int GetScriptValueAsInt_ov017_021d60f4(Struct_ov001_0215b72c*);
extern "C" int ResolveEventObjectIndex_ov001_0215ad2c(int);
extern "C" int func_ov001_0215ad3c(const char*, char*, char*);
extern "C" unsigned int LoadFileToScratchSpace_ov001_0215a750(const char*, void**);
extern "C" void SetGameObjectByIndex_0200fd38(GameState*, int, GameObject*);
extern SafeAllocator* data_ov001_021658b8[];
extern const char gDataPathFormat_ov001_02165745[];
extern const char gCHRExtension_ov001_0216574d[];
extern const char gEnemyPathMarker_ov001_02165752[];
extern const char gSubCharacterPathMarker_ov001_02165758[];
extern const char gNSBMDExtension_ov001_02165762[];

static inline int inline_ov001_0215b72c(Struct_ov001_0215b72c* arg0) {
    return ResolveEventObjectIndex_ov001_0215ad2c(GetScriptValueAsInt_ov017_021d60f4(arg0));
}

// USA: RunLoadObjectModelScriptCommand_ov001_0215b72c
extern "C" ARM int RunLoadObjectModelScriptCommand_ov001_0215b72c(Struct_ov001_0215b72c* args, int argCount) {
    GameState* gameState = GameState::GetInstance();
    SafeAllocator* allocator;
    int isLoaderLocked;
    Object3D* object;
    BackgroundLoader* backgroundLoader = BackgroundLoader::GetInstance();
    const char* filename = GetScriptValueAsString_ov017_021d612c(args);
    int eventObjectIndex = inline_ov001_0215b72c(args + 1);
    int allocatorIndex = 0;
    if (argCount >= 3) allocatorIndex = GetScriptValueAsInt_ov017_021d60f4(args + 2);
    allocator = data_ov001_021658b8[allocatorIndex];
    if (eventObjectIndex < 160 || eventObjectIndex > 191) return 0;
    char path[80];
    char archivePath[80];
    void* fileData = 0;
    unsigned int fileSize = 0;
    if (func_ov001_0215ad3c(filename, path, archivePath)) {
        backgroundLoader->GetLoadedFileInArchive(archivePath, path, &fileData, &fileSize);
    } else {
        sprintf(path, gDataPathFormat_ov001_02165745, filename);
        backgroundLoader->GetLoadedFileByName(path, &fileData, &fileSize);
    }
    isLoaderLocked = 0;
    if (!fileData) {
        BackgroundLoader::AddLockGlobal();
        isLoaderLocked = 1;
        fileSize = LoadFileToScratchSpace_ov001_0215a750(path, &fileData);
        if (!fileSize) {
            BackgroundLoader::RemoveLockGlobal();
            return 0;
        }
    }
    object = (Object3D*)allocator->Allocate(sizeof(Object3D));
    if (!object) {
        if (isLoaderLocked) BackgroundLoader::RemoveLockGlobal();
        return 0;
    }
    object->Initialize();
    if (strstr(path, gCHRExtension_ov001_0216574d)) {
        int isCCHROrCMOTArchive = 0;
        if (strstr(path, gEnemyPathMarker_ov001_02165752) || strstr(path, gSubCharacterPathMarker_ov001_02165758)) isCCHROrCMOTArchive = 1;
        ObjectArchiveLoadInfo loadInfo;
        loadInfo.allocator = allocator;
        loadInfo.fileData = fileData;
        loadInfo.unk_8 = fileSize;
        loadInfo.unk_10 = 1;
        if (isCCHROrCMOTArchive == 0) object->LoadFromCHRArchive(&loadInfo);
        else if (isCCHROrCMOTArchive == 1) object->LoadFromCCHROrCMOTArchive(&loadInfo, 0);
        object->MaybeSetBCFGAnimation(0, 0);
    } else if (strstr(path, gNSBMDExtension_ov001_02165762)) {
        void* modelFile = allocator->Allocate(fileSize);
        memcpy(modelFile, fileData, fileSize);
        object->SetModelFromFile(allocator, modelFile, fileSize, Model3D::TextureStagingMode_Normal);
    } else {
        if (isLoaderLocked) BackgroundLoader::RemoveLockGlobal();
        return 0;
    }
    if (isLoaderLocked) BackgroundLoader::RemoveLockGlobal();
    SetGameObjectByIndex_0200fd38(gameState, eventObjectIndex, (GameObject*)object);
    object->SetScale(266, 266, 266);
    return 1;
}
