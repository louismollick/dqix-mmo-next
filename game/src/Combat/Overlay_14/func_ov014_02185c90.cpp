#include <globaldefs.h>
#include "Filesystem/BackgroundLoader.h"
#include "Graphics/BGLayer.h"
#include "Resource/PAC.h"
#include "Resource/StringList.h"


struct Struct_ov003_0215d4fc {
    char unknown_0_[0x16];
    unsigned char flags_16_;
};
struct Struct_ov014_02185c90_2 {
    unsigned int defeatCount_0_0_ : 10;
    unsigned int isFullyRecorded_1_2_ : 1;
    unsigned int firstDropCount_1_3_ : 7;
    unsigned int secondDropCount_2_2_ : 7;
};
struct Struct_ov014_02185c90_4 {
    char unknown_0_[8];
    int pName_8_;
    short monsterId_c_;
    char unknown_e_[4];
    signed char family_12_;
    char unknown_13_[7];
    short monsterListId_1a_;
};
struct Struct_ov014_02185c90_5 {
    unsigned short unknown_0_;
    unsigned short unknown_2_0_ : 12;
    unsigned short hauntCount_3_4_ : 4;
};
struct Struct_ov000_021700dc {
    unsigned short unknown_0_;
    unsigned short unknown_2_0_ : 1;
};
struct Struct_ov014_02185c90_6 {
    char unknown_0_[0x1c];
    unsigned char isSubScreen_1c_0_ : 4;
    unsigned char bgIndex_1c_4_ : 4;
    char unknown_1d_[3];
};
struct Struct_ov014_02185c90_7 {
    int unknown_0_;
    void* pTextWindow_4_;
    char unknown_8_[10];
    short unknown_12_;
};
struct Struct_ov014_02185c90_8 {
    int experience_0_;
    short monsterId_4_;
    unsigned short gold_6_;
};
struct Struct_ov000_0217c638_2 {
    void** unknown_0_;
    char unknown_4_[0x18];
    char monsterHaunts_1c_[0x2c];
    struct Struct_ov014_02185c90_4* pMonsterListItem_48_;
    char unknown_4c_[4];
    struct Struct_ov014_02185c90_2* pMonsterListEntry_50_;
    char unknown_54_[4];
    struct Struct_ov014_02185c90_7* pLayout_58_;
    void* pStringList_5c_;
    const char* pFirstDropItemName_60_;
    const char* pSecondDropItemName_64_;
    void* pText_68_;
    char unknown_6c_[4];
    int emblemBGLoadTaskId_70_;
    char unknown_74_[10];
    unsigned char emblemBGLoadStep_7e_;
    unsigned char step_7f_;
    unsigned char textPage_80_;
    unsigned char flags_81_;
    char unknown_82_[10];
    short pageBGLoadTaskId_8c_;
    char unknown_8e_[5];
    unsigned char isButtonIconPending_93_;
    unsigned char isButtonIconShown_94_;
    char unknown_95_[7];
    struct Struct_ov014_02185c90_8 monsterRewards_9c_;
};
struct Struct_ov014_02185c90 {
    char unknown_0_[8];
    void* pCharacterData_8_;
    char unknown_c_[0x9c];
    short width_a8_;
    short height_aa_;
    char unknown_ac_[8];
    short characterAdvance_b4_;
    short lineHeight_b6_;
    char unknown_b8_[0x28];
};

struct PacEntry_02020cb8_4;
struct PacEntry_02020aec;
extern "C" void InitTextWindow_0204c684(void*);
struct Struct_02097054_5;
extern "C" int FindMonsterInfo_02097224(Struct_02097054_5*, int);
extern "C" void __clear(void*, int);
extern "C" void CopyCapitalizedText_0206819c(const char*, char*, int);
extern "C" void* GetMessageWindow_020421a0();
extern "C" void func_02046608(void*, int, char*, char*, int, int, unsigned char);
extern "C" void SetLayoutGroupNumber_ov023_021e24b0(void*, int, int, unsigned char, unsigned char, unsigned char, unsigned char, unsigned char, unsigned char);
extern "C" void SetLayoutGroupText_ov023_021e23d0(void*, int, int, unsigned char, unsigned char);
struct Struct_0201099c_3;
extern "C" struct Struct_ov003_0215d4fc* func_ov014_021842a0(void*, short);
struct Struct_ov014_02185c90_3;
extern "C" void* func_ov014_021893c4(Struct_ov014_02185c90_3*, int);
extern "C" struct Struct_ov000_021700dc* func_ov014_0218940c(void*, int, void*);
extern "C" int* func_ov014_02189430(void*, int, void*);
extern "C" void DrawLayoutElements_ov023_021e257c(void*);
struct BGLayer_02020cb8;
struct BGLayer_02020cb8_5;
struct BGLayer_02020cb8_6;

#define FLAGOP(e, id, stmt) do { struct Struct_ov003_0215d4fc* p = func_ov014_021842a0(e, id); if (p) { stmt; } } while (0)
#define SetBit4(e, id) FLAGOP(e, id, p->flags_16_ |= 0x10)
#define SetBit0(e, id) FLAGOP(e, id, p->flags_16_ |= 1)
#define ClrBit0(e, id) FLAGOP(e, id, p->flags_16_ &= ~1)

// USA: DrawDefeatedMonsterPage_ov014_02185c90
extern "C" ARM void DrawDefeatedMonsterPage_ov014_02185c90(struct Struct_ov000_0217c638_2* monsterPage) {
    BackgroundLoader* backgroundLoader = BackgroundLoader::GetInstance();
    if ((monsterPage->flags_81_ & 1) && monsterPage->step_7f_ == 5 && backgroundLoader->GetTaskStatus(monsterPage->pageBGLoadTaskId_8c_)) {
        void* fileName;
        void* bgPacData;
        unsigned int bgPacSize;
        int bgFileSize;
        struct Struct_ov014_02185c90 textWindow;
        char firstCapitalizedName[0x48];
        char secondCapitalizedName[0x48];
        char descriptionBuffer[0x200];
        char firstDropNameBuffer[0x48];
        char secondDropNameBuffer[0x48];
        struct Struct_ov014_02185c90_6 bgLayer;
        int bgFileCount;
        backgroundLoader->GetLoadedFileByID(monsterPage->pageBGLoadTaskId_8c_, &bgPacData, &bgPacSize);
        bgFileCount = GetNumFilesInPAC((const void*)((PacEntry_02020cb8_4*)bgPacData));
        if (bgFileCount != 0) {
            char* characterFile = (char*)GetFileInPACByIndex((void*)((PacEntry_02020aec*)bgPacData), 0, (const char**)(&fileName), (unsigned int*)(&bgFileSize));
            if (characterFile != 0) {
                InitTextWindow_0204c684(&textWindow);
                textWindow.width_a8_ = 0x20;
                textWindow.height_aa_ = 0x18;
                textWindow.characterAdvance_b4_ = 0xa;
                textWindow.lineHeight_b6_ = 0xb;
                textWindow.pCharacterData_8_ = characterFile + 0x10;
                FindMonsterInfo_02097224((Struct_02097054_5*)((char*)monsterPage + 0xc), monsterPage->pMonsterListItem_48_->monsterId_c_);
                __clear(firstCapitalizedName, 0x48);
                __clear(secondCapitalizedName, 0x48);
                __clear(descriptionBuffer, 0x200);
                __clear(firstDropNameBuffer, 0x48);
                __clear(secondDropNameBuffer, 0x48);
                CopyCapitalizedText_0206819c(monsterPage->pFirstDropItemName_60_, firstCapitalizedName, 0);
                CopyCapitalizedText_0206819c(monsterPage->pSecondDropItemName_64_, secondCapitalizedName, 0);
                char* firstDropName = firstDropNameBuffer;
                char* secondDropName = secondDropNameBuffer;
                char* description = descriptionBuffer;
                void* messageWindow = GetMessageWindow_020421a0();
                func_02046608(messageWindow, 0xa, firstCapitalizedName, firstDropName, 0x400, 0, 0);
                func_02046608(messageWindow, 0xa, secondCapitalizedName, secondDropName, 0x400, 0, 0);
                func_02046608(messageWindow, 0xa, (char*)monsterPage->pText_68_, description, 0x8c, 0, 0);
                void* layout;
                void* stringList;
                struct Struct_ov014_02185c90_2* monsterListEntry;
                struct Struct_ov014_02185c90_4* monsterListItem;
                unsigned char textPage = monsterPage->textPage_80_;
                layout = monsterPage->pLayout_58_;
                monsterListEntry = monsterPage->pMonsterListEntry_50_;
                stringList = monsterPage->pStringList_5c_;
                monsterListItem = monsterPage->pMonsterListItem_48_;
                if (layout && monsterListItem && stringList && monsterListEntry && monsterListEntry->defeatCount_0_0_) {
                    SetLayoutGroupNumber_ov023_021e24b0(layout, 2, monsterListItem->monsterListId_1a_, 8, 0xf, 1, 3, 0, 1);
                    SetLayoutGroupText_ov023_021e23d0(layout, 3, (int)monsterListItem->pName_8_, 0xa, 0xf);
                    SetLayoutGroupText_ov023_021e23d0(layout, 4, (int)(((void*)((StringList*)((Struct_0201099c_3*)stringList))->GetString(monsterListItem->family_12_))), 0xa, 0xf);
                    SetBit4(layout, 4);
                    if (&monsterPage->monsterRewards_9c_ && monsterPage->monsterRewards_9c_.monsterId_4_ > 0) {
                        SetLayoutGroupNumber_ov023_021e24b0(layout, 5, monsterPage->monsterRewards_9c_.experience_0_, 8, 0xf, 1, 6, 0, 0);
                        SetLayoutGroupNumber_ov023_021e24b0(layout, 6, monsterPage->monsterRewards_9c_.gold_6_, 8, 0xf, 1, 6, 0, 0);
                    }
                    SetLayoutGroupNumber_ov023_021e24b0(layout, 7, monsterListEntry->defeatCount_0_0_, 8, 0xf, 1, 6, 0, 0);
                    ClrBit0(layout, 8);
                    ClrBit0(layout, 0xa);
                    ClrBit0(layout, 0xc);
                    ClrBit0(layout, 9);
                    ClrBit0(layout, 0xb);
                    ClrBit0(layout, 0xd);
                    ClrBit0(layout, 0x16);
                    ClrBit0(layout, 0x14);
                    ClrBit0(layout, 0x1a);
                    ClrBit0(layout, 0x1b);
                    ClrBit0(layout, 0x17);
                    ClrBit0(layout, 0x18);
                    ClrBit0(layout, 0x19);
                    SetBit0(layout, 0x15);
                    short suffixGroupId;
                    short countGroupId;
                    short nameGroupId;
                    int isDropShown;
                    isDropShown = 0;
                    nameGroupId = 8;
                    countGroupId = 0xa;
                    suffixGroupId = 0xc;
                    if (monsterListEntry->isFullyRecorded_1_2_ || monsterListEntry->defeatCount_0_0_) {
                        isDropShown = 1;
                        if (firstDropName[0] != 0) {
                            SetBit0(layout, 8);
                            SetBit0(layout, 0xa);
                            SetBit0(layout, 0xc);
                            SetLayoutGroupText_ov023_021e23d0(layout, 8, (int)firstDropName, 0xa, 0xf);
                            SetLayoutGroupNumber_ov023_021e24b0(layout, 0xa, monsterListEntry->firstDropCount_1_3_, 8, 0xf, 1, 3, 0, 0);
                            SetLayoutGroupText_ov023_021e23d0(layout, 0xc, (int)(((void*)((StringList*)((Struct_0201099c_3*)stringList))->GetString(0xf))), 0xa, 0xf);
                            nameGroupId = 9;
                            countGroupId = 0xb;
                            suffixGroupId = 0xd;
                        }
                    }
                    if (monsterListEntry->secondDropCount_2_2_ || monsterListEntry->isFullyRecorded_1_2_) {
                        if (secondDropName[0] != 0) {
                            isDropShown = 1;
                            SetBit0(layout, nameGroupId);
                            SetBit0(layout, countGroupId);
                            SetBit0(layout, suffixGroupId);
                            SetLayoutGroupText_ov023_021e23d0(layout, nameGroupId, (int)secondDropName, 0xa, 0xf);
                            SetLayoutGroupNumber_ov023_021e24b0(layout, countGroupId, monsterListEntry->secondDropCount_2_2_, 8, 0xf, 1, 3, 0, 0);
                            SetLayoutGroupText_ov023_021e23d0(layout, suffixGroupId, (int)(((void*)((StringList*)((Struct_0201099c_3*)stringList))->GetString(0xf))), 0xa, 0xf);
                        }
                    }
                    if (isDropShown == 0) {
                        SetBit0(layout, 0x16);
                        SetLayoutGroupText_ov023_021e23d0(layout, 0x16, (int)(((void*)((StringList*)((Struct_0201099c_3*)stringList))->GetString(0xe))), 0xa, 0xf);
                    }
                    SetLayoutGroupText_ov023_021e23d0(layout, 0x13, (int)description, 0xa, 0xf);
                    if (monsterListEntry->isFullyRecorded_1_2_) {
                        ClrBit0(layout, 0x14);
                        SetBit0(layout, 0x17);
                        SetLayoutGroupText_ov023_021e23d0(layout, 0x17, (int)(((void*)((StringList*)((Struct_0201099c_3*)stringList))->GetString(0x1c))), 8, 0xf);
                        SetBit0(layout, 0x18);
                        SetLayoutGroupNumber_ov023_021e24b0(layout, 0x18, textPage + 1, 8, 0xf, 0, 1, 0, 0);
                        SetBit0(layout, 0x19);
                        SetLayoutGroupNumber_ov023_021e24b0(layout, 0x19, 2, 8, 0xf, 0, 1, 0, 0);
                    }
                    ClrBit0(layout, 0xe);
                    ClrBit0(layout, 0xf);
                    ClrBit0(layout, 0x10);
                    int i;
                    short hauntGroupId;
                    struct Struct_ov014_02185c90_5* monsterHauntsEntry = (struct Struct_ov014_02185c90_5*)func_ov014_021893c4((Struct_ov014_02185c90_3*)monsterPage->monsterHaunts_1c_, -1);
                    if (monsterHauntsEntry) {
                        hauntGroupId = 0xe;
                        for (i = 0; i < 2; i++) {
                            if (i < monsterHauntsEntry->hauntCount_3_4_) {
                                SetBit0(layout, hauntGroupId);
                                struct Struct_ov000_021700dc* haunt = func_ov014_0218940c(monsterPage->monsterHaunts_1c_, i, monsterHauntsEntry);
                                int* hauntName = func_ov014_02189430(monsterPage->monsterHaunts_1c_, i, monsterHauntsEntry);
                                if (haunt->unknown_2_0_) {
                                    SetLayoutGroupText_ov023_021e23d0(layout, hauntGroupId, (int)((void*)*hauntName), 0xa, 0xf);
                                } else {
                                    SetLayoutGroupText_ov023_021e23d0(layout, hauntGroupId, (int)(((void*)((StringList*)((Struct_0201099c_3*)stringList))->GetString(0x15))), 0xa, 0xf);
                                }
                                hauntGroupId++;
                            }
                        }
                        if (monsterHauntsEntry->hauntCount_3_4_ >= 3) {
                            if (func_ov014_0218940c(monsterPage->monsterHaunts_1c_, 2, monsterHauntsEntry)->unknown_2_0_) {
                                SetBit0(layout, 0x10);
                                SetLayoutGroupText_ov023_021e23d0(layout, 0x10, (int)(((void*)((StringList*)((Struct_0201099c_3*)stringList))->GetString(0x10))), 0xa, 0xf);
                            }
                        }
                    }
                }
                struct Struct_ov014_02185c90_7* pageLayout = monsterPage->pLayout_58_;
                pageLayout->pTextWindow_4_ = &textWindow;
                pageLayout->unknown_12_ = 1;
                DrawLayoutElements_ov023_021e257c(monsterPage->pLayout_58_);
                ((BGLayer*)((BGLayer_02020cb8*)&bgLayer))->Reset();
                ((BGLayer*)((unsigned char*)&bgLayer))->ConfigureTextMode(0);
                bgLayer.isSubScreen_1c_0_ = 0;
                bgLayer.bgIndex_1c_4_ = 1;
                ((BGLayer*)(&bgLayer))->SetPriority(1);
                ((BGLayer*)((BGLayer_02020cb8_5*)&bgLayer))->SetOffset(0, 0);
                for (int i = 0; i < bgFileCount; i++) {
                    void* bgFileData = GetFileInPACByIndex((void*)((PacEntry_02020aec*)bgPacData), i, (const char**)(&fileName), (unsigned int*)(&bgFileSize));
                    if (bgFileData) {
                        memcpy(monsterPage->unknown_0_[i], bgFileData, bgFileSize);
                        ((BGLayer*)(&bgLayer))->StageGraphicsFileBuffer2((const void*)(monsterPage->unknown_0_[i]));
                    }
                }
                monsterPage->flags_81_ &= ~0x20;
            }
        }
        backgroundLoader->RemoveTask(monsterPage->pageBGLoadTaskId_8c_);
        monsterPage->pageBGLoadTaskId_8c_ = -1;
        monsterPage->step_7f_++;
    }
    if ((monsterPage->flags_81_ & 0x10) && monsterPage->emblemBGLoadStep_7e_ == 1 && backgroundLoader->GetTaskStatus(monsterPage->emblemBGLoadTaskId_70_)) {
        void* fileName;
        void* bgPacData;
        unsigned int bgPacSize;
        int bgFileSize;
        struct Struct_ov014_02185c90_6 bgLayer;
        backgroundLoader->GetLoadedFileByID(monsterPage->emblemBGLoadTaskId_70_, &bgPacData, &bgPacSize);
        int bgFileCount = GetNumFilesInPAC((const void*)((PacEntry_02020cb8_4*)bgPacData));
        ((BGLayer*)((BGLayer_02020cb8*)&bgLayer))->Reset();
        ((BGLayer*)((unsigned char*)&bgLayer))->ConfigureTextMode(0);
        bgLayer.isSubScreen_1c_0_ = 0;
        bgLayer.bgIndex_1c_4_ = 1;
        ((BGLayer*)(&bgLayer))->SetPriority(1);
        ((BGLayer*)((BGLayer_02020cb8_5*)&bgLayer))->SetOffset(0, 0);
        for (int i = 0; i < bgFileCount; i++) {
            void* bgFileData = GetFileInPACByIndex((void*)((PacEntry_02020aec*)bgPacData), i, (const char**)(&fileName), (unsigned int*)(&bgFileSize));
            if (bgFileData) {
                ((BGLayer*)(&bgLayer))->ProcessGraphicsFileMetadata((const void*)((char*)bgFileData));
                ((BGLayer*)((BGLayer_02020cb8_6*)&bgLayer))->StageGraphicsFileBuffer((const void*)((char*)bgFileData));
            }
        }
        backgroundLoader->RemoveTask(monsterPage->emblemBGLoadTaskId_70_);
        monsterPage->emblemBGLoadTaskId_70_ = -1;
        monsterPage->emblemBGLoadStep_7e_ = 0;
        monsterPage->flags_81_ &= ~0x10;
        monsterPage->isButtonIconShown_94_ = monsterPage->isButtonIconPending_93_;
        monsterPage->isButtonIconPending_93_ = 0;
    }
}
