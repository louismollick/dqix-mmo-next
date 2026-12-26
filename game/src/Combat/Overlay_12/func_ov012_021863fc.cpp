#include "host.h"
#include <globaldefs.h>
#include "Resource/FontBankLoader.h"
#include "GameState/GameState.h"
#include "Filesystem/BackgroundLoader.h"
#include "Memory/SafeAllocator.h"
#include "NitroSDK/Graphics.h"
#include "NitroSDK/Cache.h"
#include "NitroSDK/LoadToVRAM.h"
#include "std_library_functions.h"
#include "Resource/Brightness.h"





struct Struct_ov012_021863fc_3
{
    char unknown_0_[0x5c];
    void* pTextBuffer_5c_;
    char unknown_60_[0x998 - 0x60];
    int isOpen_998_;
};

struct Struct_ov012_021863fc_9
{
    short unknown_0_[10];
    unsigned char gender_14_0_ : 1;
    unsigned char unknown_14_1_ : 3;
    unsigned char unknown_14_4_ : 4;
};

struct Struct_ov012_021863fc_11
{
    char unknown_0_[0x488];
    Struct_ov012_021863fc_9 appearance_488_;
};

struct Struct_ov012_021863fc_12
{
    char unknown_0_[0x150];
    Struct_ov012_021863fc_11* pPartyMemberData_150_;
};

struct Struct_ov012_021863fc_13
{
    unsigned int unknown_0_0_ : 12;
    unsigned int unknown_1_4_ : 4;
    unsigned int unknown_2_0_ : 5;
    unsigned int unknown_2_5_ : 4;
    unsigned int unknown_3_1_ : 1;
    unsigned int unknown_3_2_ : 1;
    unsigned int unknown_3_3_ : 1;
    unsigned int unknown_3_4_ : 1;
    unsigned int unknown_3_5_ : 1;
    unsigned int unknown_3_6_ : 1;
    unsigned int unknown_3_7_ : 1;
    unsigned int unknown_4_0_ : 9;
    int unknown_5_1_ : 10;
    int unknown_6_3_ : 11;
    int hasSeenIntroduction_7_6_ : 1;
    unsigned int unknown_7_7_ : 1;
};

struct Struct_01ff8b48_6
{
    char unknown_0_[0x5400];
    Struct_ov012_021863fc_13 unknown_5400_;
};

struct Struct_01ff8b48_7
{
    char unknown_0_[0x29c];
    Struct_01ff8b48_6 unknown_29c_;
};

struct Struct_ov012_021863fc
{
    char unknown_0_[0x5f4];
    void* pProfileStrings_5f4_;
    void* pAccoladeNames_5f8_;
    char* pProfileText_5fc_;
    char unknown_600_[4];
    void* pSpriteSet_604_;
    void* pMetatiles_608_;
    char unknown_60c_[0x614 - 0x60c];
};

struct Struct_ov012_021863fc_2
{
    char unknown_0_[0x20];
    SafeAllocator allocators_20_[7];
    char unknown_ac_[0xd28 - 0xac];
    Struct_ov012_021863fc playerInfoPanel_d28_;
    char stringList_133c_[8];
    char accoladeNames_1344_[0x18];
    void* unknown_135c_;
    void* unknown_1360_;
    void* unknown_1364_;
    void* pSubScreenSpriteSet_1368_;
    void* pSubScreenMetatiles_136c_;
    unsigned char step_1370_;
    unsigned char activeWindowId_1371_;
    char unknown_1372_[2];
    char* pTextBuffer_1374_;
    const char* unknown_1378_;
    void* pCharacterData_137c_;
    int loadTaskIds_1380_[6];
    char unknown_1398_[0x13bc - 0x1398];
    char* pProfileText_13bc_;
    signed char* pDQLocationIds_13c0_;
    unsigned short dqLocationCount_13c4_0_ : 5;
    unsigned short accoladeCount_13c4_5_ : 11;
    char unknown_13c6_[2];
    unsigned short* pAccoladeIds_13c8_;
    unsigned int* pEarnedAccoladeBits_13cc_;
};

struct StringList_02072a68_2;

extern "C" int GetResources_0200fb8c(int* gameState);
extern "C" int IsQueueEmpty_02046b08(void** queue);
extern "C" void* func_020d6c00();
extern "C" void SetGlobalFlags_020466e4(unsigned int* globalFlags, unsigned int mask);
extern "C" Struct_ov012_021863fc_3* GetMessageWindow_020421a0();
extern "C" void SuspendMapDisplay_020dc2bc();
extern "C" void func_ov012_02185e18(Struct_ov012_021863fc_2* arg0);
extern "C" void CopyProfileScript_ov012_02185ea8(char* profileMenu);
extern "C" void LoadProfileTitleNames_ov012_02185f04(char* profileMenu);
extern "C" void LoadProfileMenuWindows_ov012_02185f74(Struct_ov012_021863fc_2* profileMenu);
extern "C" void LoadProfileMenuSprites_ov012_021861e0(Struct_ov012_021863fc_2* profileMenu);
extern "C" void func_ov012_021862fc(Struct_ov012_021863fc_2* arg0);
extern "C" void func_ov012_02184654(Struct_ov012_021863fc_2* arg0);
void SetSubBrightness(GameResources* resources, int brightness, int frames);
int IsSubBrightnessTransitionActive(GameResources* resources);
extern "C" void InitPlayerInfoPanel_ov023_021e7220(void* panel, int page);
extern "C" void func_ov023_021e71b4(void* arg0, SafeAllocator* arg1);
extern "C" int UpdatePlayerInfoPanelLoad_ov023_021e76c4(void* panel);
extern "C" int GetProtagonistObjectIndex_020100a8(GameState* gameState);
extern "C" void func_ov023_021e7b34(void* arg0, int arg1);
extern "C" void func_ov012_0218adac(Struct_ov012_021863fc_2* arg0, int arg1, int arg2, int arg3);
extern "C" void* func_0205ec34();
extern "C" int func_0206dfb0(int arg0, unsigned char* arg1, int arg2);
extern "C" const char* FindStringInList_02072a68(StringList_02072a68_2* stringList, int stringId);
extern "C" void StartMessage_0204500c(Struct_ov012_021863fc_3* window, const char* text, int arg2, int arg3);

extern "C" const char gProfileTitlePathFormat_ov012_0218b224[];
extern "C" const char gProfileTitleFileNameFormat_ov012_0218b23b[];
extern "C" const char gProfileStringPath_ov012_0218b24e[];
extern "C" const char gProfileStringFileName_ov012_0218b263[];
extern "C" const char gProfileGreetingPath_ov012_0218b274[];
extern "C" const char gProfileGreetingFileName_ov012_0218b289[];
extern "C" const char gTopMenuBGPath_ov012_0218b29a[];
extern "C" const char gProfileSpritePath_ov012_0218b2ad[];
extern "C" const char gProfileSpriteFileName_ov012_0218b2c2[];
extern "C" const char gProfileSharedSpritePath_ov012_0218b2d3[];

static inline Struct_ov012_021863fc_13* inline_ov012_021863fc(GameState* arg0)
{
    return &((Struct_01ff8b48_7*)arg0)->unknown_29c_.unknown_5400_;
}

// USA: UpdateProfileMenuLoad_ov012_021863fc
extern "C" ARM void UpdateProfileMenuLoad_ov012_021863fc(Struct_ov012_021863fc_2* profileMenu)
{
    GameState* gameState = GameState::GetInstance();
    GameResources* gameResources = (GameResources*)GetResources_0200fb8c((int*)gameState);
    BackgroundLoader* backgroundLoader = BackgroundLoader::GetInstance();
    GetFontLoader_02094a00();
    if (profileMenu->step_1370_ == 0)
    {
        if (IsQueueEmpty_02046b08(*(void***)((char*)gameResources + 0x3700)))
        {
            SetFlags00(gameResources, 0x10);
            SetGlobalFlags_020466e4((unsigned int*)func_020d6c00(), 0xf);
            profileMenu->pTextBuffer_1374_ = (char*)GetMessageWindow_020421a0()->pTextBuffer_5c_;
            unsigned int gender = 0;
            Struct_ov012_021863fc_12* protagonist = (Struct_ov012_021863fc_12*)gameState->GetProtagonist();
            if (protagonist != 0)
                gender = protagonist->pPartyMemberData_150_->appearance_488_.gender_14_0_;
            char accoladeArchiveName[0x40];
            char accoladeFileName[0x20];
            sprintf(accoladeArchiveName, gProfileTitlePathFormat_ov012_0218b224, gender);
            sprintf(accoladeFileName, gProfileTitleFileNameFormat_ov012_0218b23b, gender);
            profileMenu->loadTaskIds_1380_[0] = backgroundLoader->QueueLoadFileInGP2(gProfileStringPath_ov012_0218b24e, gProfileStringFileName_ov012_0218b263, 0);
            profileMenu->loadTaskIds_1380_[1] = backgroundLoader->QueueLoadFileInGP2(gProfileGreetingPath_ov012_0218b274, gProfileGreetingFileName_ov012_0218b289, 0);
            profileMenu->loadTaskIds_1380_[2] = backgroundLoader->QueueLoadFileInGP2(accoladeArchiveName, accoladeFileName, 0);
            profileMenu->loadTaskIds_1380_[3] = backgroundLoader->QueueLoadFile(gTopMenuBGPath_ov012_0218b29a, 0);
            profileMenu->loadTaskIds_1380_[4] = backgroundLoader->QueueLoadFileInGP2(gProfileSpritePath_ov012_0218b2ad, gProfileSpriteFileName_ov012_0218b2c2, 0);
            profileMenu->loadTaskIds_1380_[5] = backgroundLoader->QueueLoadFile(gProfileSharedSpritePath_ov012_0218b2d3, 0);
            SuspendMapDisplay_020dc2bc();
            profileMenu->step_1370_++;
        }
        return;
    }
    else if (profileMenu->step_1370_ == 1)
    {
        int i;
        int finishedCount = 0;
        for (i = 0; i < 6; i++)
        {
            if (profileMenu->loadTaskIds_1380_[i] == -1)
            {
                finishedCount++;
            }
            else if (backgroundLoader->GetTaskStatus(profileMenu->loadTaskIds_1380_[i]))
            {
                switch (i)
                {
                    case 0:
                        func_ov012_02185e18(profileMenu);
                        break;
                    case 1:
                        CopyProfileScript_ov012_02185ea8((char*)profileMenu);
                        break;
                    case 2:
                        LoadProfileTitleNames_ov012_02185f04((char*)profileMenu);
                        break;
                    case 3:
                        LoadProfileMenuWindows_ov012_02185f74(profileMenu);
                        break;
                    case 4:
                        LoadProfileMenuSprites_ov012_021861e0(profileMenu);
                        break;
                    case 5:
                        func_ov012_021862fc(profileMenu);
                        break;
                }
                break;
            }
        }
        if (finishedCount == 6)
            profileMenu->step_1370_++;
        return;
    }
    else if (profileMenu->step_1370_ == 2)
    {
        func_ov012_02184654(profileMenu);
        BG0CNT = (BG0CNT & ~3) | 3;
        BG1CNT = (BG1CNT & ~3) | 2;
        BG2CNT = (BG2CNT & ~3) | 1;
        BG3CNT = (BG3CNT & ~3) | 0;
        DISPCNT = (DISPCNT & ~0x1f00) | 0x1f00;
        FontLoader_0208cb08* fontLoader = GetFontLoader_02094a00();
        CancelFontLoad_02094ab0(fontLoader);
        RequestFontLoad_02094b34(fontLoader, 0x6e, 0x1ff, 0, 0);
        SetSubBrightness(gameResources, -16, 15);
        profileMenu->step_1370_++;
        return;
    }
    else if (profileMenu->step_1370_ == 3)
    {
        if (UpdateFontLoad_02094b4c(GetFontLoader_02094a00()) && !IsSubBrightnessTransitionActive(gameResources))
        {
            SuspendMapDisplay_020dc2bc();
            profileMenu->allocators_20_[2].Reset();
            InitPlayerInfoPanel_ov023_021e7220(&profileMenu->playerInfoPanel_d28_, 2);
            func_ov023_021e71b4(&profileMenu->playerInfoPanel_d28_, &profileMenu->allocators_20_[2]);
            profileMenu->playerInfoPanel_d28_.pProfileStrings_5f4_ = &profileMenu->stringList_133c_;
            profileMenu->playerInfoPanel_d28_.pAccoladeNames_5f8_ = &profileMenu->accoladeNames_1344_;
            profileMenu->playerInfoPanel_d28_.pProfileText_5fc_ = profileMenu->pProfileText_13bc_;
            profileMenu->playerInfoPanel_d28_.pSpriteSet_604_ = profileMenu->pSubScreenSpriteSet_1368_;
            profileMenu->playerInfoPanel_d28_.pMetatiles_608_ = profileMenu->pSubScreenMetatiles_136c_;
            profileMenu->step_1370_++;
            return;
        }
    }
    else if (profileMenu->step_1370_ == 4)
    {
        if (UpdatePlayerInfoPanelLoad_ov023_021e76c4(&profileMenu->playerInfoPanel_d28_))
        {
            func_ov023_021e7b34(&profileMenu->playerInfoPanel_d28_, GetProtagonistObjectIndex_020100a8(gameState));
            func_ov012_0218adac(profileMenu, 1, -1, 0);
            SetSubBrightness(gameResources, 0, 15);
            void* flagManager = func_0205ec34();
            for (int i = 0; i < 0x12; i++)
            {
                if (func_0206dfb0((int)flagManager, (unsigned char*)flagManager + 0x8c, i + 0x200))
                {
                    profileMenu->pDQLocationIds_13c0_[profileMenu->dqLocationCount_13c4_0_] = i;
                    profileMenu->dqLocationCount_13c4_0_++;
                }
            }
            for (int i = 0; i < 0x1e0; i++)
            {
                if (profileMenu->pEarnedAccoladeBits_13cc_[i / 32] & (1 << (i % 32)))
                {
                    profileMenu->pAccoladeIds_13c8_[profileMenu->accoladeCount_13c4_5_] = i;
                    profileMenu->accoladeCount_13c4_5_++;
                }
            }
            Struct_ov012_021863fc_13* profile = inline_ov012_021863fc(gameState);
            if (profile->hasSeenIntroduction_7_6_ == 0)
            {
                profileMenu->step_1370_++;
            }
            else
            {
                profileMenu->activeWindowId_1371_ = 1;
                profileMenu->step_1370_ = 0;
            }
            unsigned short dimColor = 0x294a;
            void* paletteBuffer = profileMenu->pCharacterData_137c_;
            memcpy(paletteBuffer, &dimColor, sizeof(dimColor));
            CleanInvalidateCacheRange((const void*)(paletteBuffer), sizeof(dimColor));
            host_window_tint(paletteBuffer, dimColor);
            LoadToMainBGStandardPalette(paletteBuffer, 4, sizeof(dimColor));
            CleanCacheRange(paletteBuffer, sizeof(dimColor));
            unsigned short darkColor = 0x1ce7;
            void* darkPaletteBuffer = profileMenu->pCharacterData_137c_;
            memcpy(darkPaletteBuffer, &darkColor, sizeof(darkColor));
            CleanInvalidateCacheRange((const void*)(darkPaletteBuffer), sizeof(darkColor));
            host_window_tint(darkPaletteBuffer, darkColor);
            LoadToMainBGStandardPalette(darkPaletteBuffer, 8, sizeof(darkColor));
            CleanCacheRange(darkPaletteBuffer, sizeof(darkColor));
            return;
        }
    }
    else if (profileMenu->step_1370_ == 5)
    {
        Struct_ov012_021863fc_3* messageWindow = GetMessageWindow_020421a0();
        StartMessage_0204500c(messageWindow, FindStringInList_02072a68((StringList_02072a68_2*)profileMenu->stringList_133c_, 500), 0, 0xe3);
        messageWindow->isOpen_998_ = 1;
        profileMenu->step_1370_++;
        return;
    }
    else if (profileMenu->step_1370_ == 6)
    {
        if (GetMessageWindow_020421a0()->isOpen_998_ == 0)
        {
            Struct_ov012_021863fc_13* profile = inline_ov012_021863fc(gameState);
            profile->hasSeenIntroduction_7_6_ = 1;
            profileMenu->activeWindowId_1371_ = 1;
            profileMenu->step_1370_ = 0;
        }
    }
}
