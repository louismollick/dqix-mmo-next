#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "Filesystem/BackgroundLoader.h"
#include "Memory/SafeAllocator.h"
#include "NitroSDK/ColorEffects.h"
#include "NitroSDK/Graphics.h"
#include "std_library_functions.h"
#include "Input/Input.h"
#include "Filesystem/FileIO.h"
#include "Combat/Movie.h"

struct Struct_02013fb4;
struct GameState_02000c9c_12;
struct MusicManager_02109bf4_4;
struct MusicManager_02000c9c_16;
struct SoundEffectManager_02000c9c_17;

struct Struct_ov016_0218b5c4 {
    SafeAllocator allocator_0_;
};

struct Struct_ov016_0218b5c4_3 {
    MovieEntry* unknown_0_;
    int unknown_4_;
    int unknown_8_;
};

extern "C" void WriteBrightnessRegister_020c39a0(short* reg, int brightness);
extern "C" void MapVRAMBanksToMainBG(int v);
extern "C" void SetMainDisplayAndBGMode_020c391c(int displayMode, int bgMode, int isBG03D);
extern "C" void ReleaseFileTablesForSpace_020a0cc4(unsigned int);
extern "C" void* AllocateRoundedSize_02012d88(AllocatorUnion* allocator, unsigned int size);
extern "C" void SetPrintMode_02028d68(int mode);
extern "C" void func_02028ddc(void* arg0);
extern "C" void func_02028dec(int);
extern "C" void Set3DClearColorAndDepth_020c5588(int color, int alpha, int depth, int polygonId, int isFogEnabled);
extern "C" void SetOrthographicProjection_020c5770(int top, int bottom, int left, int right, int nearPlane, int farPlane, int matrixScale, int isLoadedAsProjection, void* projectionMatrix);
extern "C" int SetMainScreenOnTop_ov016_0218bc70(int isOnTop);
extern "C" void InitMovieList_ov016_0218e00c(Struct_ov016_0218b5c4_3* list);
struct Struct_ov016_0218b5c4_4;
extern "C" void LoadMovieList_ov016_0218e098(Struct_ov016_0218b5c4_4*, int);
extern "C" void WaitForVBlank_020c9820();
extern "C" void TurnOnMainDisplay_020c38d4();
extern "C" int GetRequestedMovie_020115a8(GameState_02000c9c_12* gameState);
extern "C" void UpdateInput_02012efc();
extern "C" void Swap3DBuffers_020d86d0(int keepTranslucentOrder, int useWDepth);
extern "C" void func_020e57e0(Struct_020e57e0* arg0);
extern "C" void func_020e57f4(int, int, Struct_02013fb4*, int);
extern "C" int GetTitleState_0201201c(void* gameState);
struct Struct_ov016_0218b5c4_6;
extern "C" MovieEntry* FindMovieEntryById_ov016_0218e124(Struct_ov016_0218b5c4_6**, int);
extern "C" void StopMusic_0209c678(MusicManager_02109bf4_4* manager, int fadeDuration);
extern "C" void StopStream_0203ad88(void* manager, void* handle, int fadeDuration);
extern "C" void UpdateSound_020bbd9c();
extern "C" void CloseSoundEffectArchive_0205e8d4(void* manager);
extern "C" void CloseSoundArchive_0203a950(void* manager);
extern "C" void InitSoundEffectManager_0205e88c(SoundEffectManager_02000c9c_17* manager);
extern "C" void InitMusicManager_0209c174(MusicManager_02000c9c_16* manager);
extern "C" void func_0209c2b8(void* arg0);
extern "C" void LoadSoundEffectSet_0205ea20(void* arg0, int soundSet);
extern "C" void OpenMusicArchive_0209c290(void* manager);
extern "C" void func_02012da4(AllocatorUnion* arg0, void* arg1);
extern "C" void LoadFileTables_020a0c0c();
extern "C" void ShowTitleButtons_ov016_0218caa8();

extern AllocatorUnion gMainHeap_02114e20;
extern char gMusicManager_02109bf4;
extern char gSoundEffectManager_02108760;
extern const char data_ov016_0219cfcc[];
extern const char data_ov016_0219cfe6[];
extern const char data_ov016_0219cff7[];
extern const char data_ov016_0219d011[];
extern const char data_ov016_0219d022[];

static inline void inline_ov016_0218b5c4(int arg0) { DISPCNT = (DISPCNT & ~0x7000000) | (arg0 << 24); }
static inline void inline_ov016_0218b5c4_2(int arg0) { DISPCNT = (DISPCNT & ~0x38000000) | (arg0 << 27); }
// USA: RunMovieScene_ov016_0218b5c4
extern "C" ARM void RunMovieScene_ov016_0218b5c4(Struct_ov016_0218b5c4* allocator) {
    char topScreenPath[0x50];
    char bottomScreenPath[0x50];
    Struct_ov016_0218b5c4_3 list;
    Struct_020e57e0 subtitles;
    unsigned int fileSize;

    GameState* gameState = GameState::GetInstance();
    WriteBrightnessRegister_020c39a0((short*)0x400006c, -16);
    WriteBrightnessRegister_020c39a0((short*)0x400106c, -16);
    MapVRAMBanksToMainBG(1);
    inline_ov016_0218b5c4(0);
    inline_ov016_0218b5c4_2(0);
    SetMainDisplayAndBGMode_020c391c(1, 0, 1);
    volatile unsigned short* controlRegister = (volatile unsigned short*)0x4000008;
    controlRegister[0] = (controlRegister[0] & ~0x3) | 0x1;
    controlRegister[1] = controlRegister[1] & ~0x3;
    ColorEffect_ConfigureAlphaBlend(0x4000050, BLEND_TARGET_BG0, BLEND_TARGET_BACKDROP, 0x1f, 0x1f);
    ColorEffect_ConfigureAlphaBlend(0x4000050, BLEND_TARGET_BG1, BLEND_TARGET_BG0, 0x1f, 0);
    ReleaseFileTablesForSpace_020a0cc4(0x100000);
    allocator->allocator_0_.CreateTypeB(AllocateRoundedSize_02012d88(&gMainHeap_02114e20, 0x100000), 0x100000, 4);
    void* screenBitmap = allocator->allocator_0_.Allocate(0x6000);
    SetPrintMode_02028d68(3);
    func_02028ddc(screenBitmap);
    func_02028dec(0);
    Set3DClearColorAndDepth_020c5588(0, 0x10, 0x7fff, 0x3f, 0);
    SetOrthographicProjection_020c5770(0, 0xc0000, 0, 0x100000, -0x400000, 0x400000, 0x400000, 1, 0);
    Draw::store(0);
    SetMainScreenOnTop_ov016_0218bc70(0);

    InitMovieList_ov016_0218e00c(&list);
    LoadMovieList_ov016_0218e098((Struct_ov016_0218b5c4_4*)&list, (int)allocator);
    WaitForVBlank_020c9820();
    TurnOnMainDisplay_020c38d4();
    DISPCNTSUB |= 0x10000;
    DISPCNT = (DISPCNT & ~0x1f00) | 0x300;
    WriteBrightnessRegister_020c39a0((short*)0x400006c, -16);
    WriteBrightnessRegister_020c39a0((short*)0x400106c, -16);

    int id = GetRequestedMovie_020115a8((GameState_02000c9c_12*)gameState);
    UpdateInput_02012efc();

    func_020e57e0(&subtitles);
    BackgroundLoader::GetInstance();
    if (id > 0) {
        BackgroundLoader::AddLockGlobal();
        BackgroundLoader::FreeAllocationsGlobal();
        void* subtitleFile = 0;
        switch (id) {
        case 4:
            subtitleFile = ExtractFileFromGP2((const char*)(data_ov016_0219cfcc), (const char*)(data_ov016_0219cfe6), (unsigned int*)(&fileSize));
            break;
        case 8:
            subtitleFile = ExtractFileFromGP2((const char*)(data_ov016_0219cff7), (const char*)(data_ov016_0219d011), (unsigned int*)(&fileSize));
            break;
        }
        if (subtitleFile != 0) {
            func_020e57f4((int)&subtitles, (int)allocator, (Struct_02013fb4*)subtitleFile, fileSize);
        }
        BackgroundLoader::RemoveLockGlobal();
    }
    Swap3DBuffers_020d86d0(0, 1);

    if (id >= 0) {
        WriteBrightnessRegister_020c39a0((short*)0x400006c, -16);
        WriteBrightnessRegister_020c39a0((short*)0x400106c, -16);
        MovieEntry* entry = FindMovieEntryById_ov016_0218e124((Struct_ov016_0218b5c4_6**)&list, id);
        if (entry != 0) {
            if (entry->isSoundReloaded != 0) {
                StopMusic_0209c678((MusicManager_02109bf4_4*)&gMusicManager_02109bf4, 0);
                StopStream_0203ad88(&gMusicManager_02109bf4, 0, 0);
                UpdateSound_020bbd9c();
                CloseSoundEffectArchive_0205e8d4(&gSoundEffectManager_02108760);
                CloseSoundArchive_0203a950(&gMusicManager_02109bf4);
                InitSoundEffectManager_0205e88c((SoundEffectManager_02000c9c_17*)&gSoundEffectManager_02108760);
                InitMusicManager_0209c174((MusicManager_02000c9c_16*)&gMusicManager_02109bf4);
                func_0209c2b8(&gMusicManager_02109bf4);
            }
            bool isTitle = GetTitleState_0201201c(gameState) == 5;
            SetMainScreenOnTop_ov016_0218bc70(entry->upperFile != 0);
            if (isTitle) ShowTitleButtons_ov016_0218caa8();
            WriteBrightnessRegister_020c39a0((short*)0x400006c, 0);
            WriteBrightnessRegister_020c39a0((short*)0x400106c, 0);
            if (entry->upperFile != 0) sprintf(topScreenPath, data_ov016_0219d022, entry->upperFile);
            if (entry->lowerFile != 0) sprintf(bottomScreenPath, data_ov016_0219d022, entry->lowerFile);
            PlayMovie(entry->upperFile != 0 ? topScreenPath : 0, entry->lowerFile != 0 ? bottomScreenPath : 0, entry, isTitle, &subtitles);
            if (entry->isSoundReloaded != 0) {
                CloseSoundEffectArchive_0205e8d4(&gSoundEffectManager_02108760);
                CloseSoundArchive_0203a950(&gMusicManager_02109bf4);
                InitSoundEffectManager_0205e88c((SoundEffectManager_02000c9c_17*)&gSoundEffectManager_02108760);
                InitMusicManager_0209c174((MusicManager_02000c9c_16*)&gMusicManager_02109bf4);
                LoadSoundEffectSet_0205ea20(&gSoundEffectManager_02108760, 100);
                OpenMusicArchive_0209c290(&gMusicManager_02109bf4);
            }
        }
    }

    WriteBrightnessRegister_020c39a0((short*)0x400006c, -16);
    WriteBrightnessRegister_020c39a0((short*)0x400106c, -16);
    SignedAllocatorHeader* allocatorHeader = allocator->allocator_0_.GetSignedAllocator();
    allocator->allocator_0_.Destroy();
    func_02012da4(&gMainHeap_02114e20, allocatorHeader);
    LoadFileTables_020a0c0c();
    func_02028ddc(0);
}
