#include "host.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "std_library_functions.h"
#include "NitroSDK/Cache.h"
#include "NitroSDK/LoadToVRAM.h"
#include "NitroSDK/Matrix.h"
#include "Resource/GameResources.h"
#include "Resource/GameStrings.h"




extern "C" unsigned short func_ov004_0215eb20(void* arg0, int arg1);
extern "C" GameObject* GetPartyMemberBaseByIndex_0200ff1c(GameState* gameState, int index);

struct Struct_ov004_0215f770 {
    unsigned int unknown_0_0_ : 7;
    unsigned int weaponType_0_7_ : 4;
    unsigned int unknown_1_3_ : 21;
};

struct Struct_ov004_0215f770_2 {
    struct Struct_ov004_0215f770* pEquipData_0_;
    char* pName_4_;
    char unknown_8_[0x10];
    short itemId_18_;
    char unknown_1a_[6];
};

struct Struct_ov004_0215f0c0_10 {
    char unknown_0_[0xc];
    unsigned char flags_c_;
    char unknown_d_[0x22 - 0xd];
    unsigned short metatileIndex_22_;
    unsigned short firstOBJIndex_24_;
};

struct Struct_0200fb08;
struct Struct_ov004_0215f770_3;
struct Struct_ov004_0215f770_4;

void* data_ov004_021707f4;
unsigned char data_ov004_02170814[4];
int data_ov004_021707f8;
int data_ov004_021707fc;
char* data_ov004_02170800;
int data_ov004_02170804;
int data_ov004_02170808;
int data_ov004_0217080c;
char* data_ov004_02170810;
unsigned char data_ov004_021707e8;
unsigned char data_ov004_021707f2;
signed char data_ov004_021707f3;
unsigned char data_ov004_021707ec;
signed char data_ov004_021707ed;
unsigned char data_ov004_021707ea;
signed char data_ov004_021707f1;
unsigned char data_ov004_021707e9;
unsigned char data_ov004_021707f0;
unsigned char data_ov004_021707eb;
unsigned char data_ov004_021707ef;
signed char data_ov004_021707ee;
short data_ov004_02170818[4];
unsigned char data_ov004_02170820[12];
unsigned char data_ov004_0217082c[12];
unsigned char data_ov004_02170845[13];
unsigned char gUnlockedVocationFlags_ov004_02170838[13];
int data_ov004_02170854[13];
short data_ov004_02170888[8][4];
extern int data_ov004_0216fe5c[13];
extern unsigned char data_ov004_0216fdf4[8];
extern int data_ov004_0216fe1c[8];
extern char* data_ov004_021704a4[8][4];
extern char data_ov004_021708c8[];

// USA: func_ov004_0215ef14
extern "C" ARM void func_ov004_0215ef14() {
    GameObject* var0 = GetPartyMemberBaseByIndex_0200ff1c(GameState::GetInstance(), data_ov004_02170804);
    int var1 = 0;
    for (int var2 = 1; var2 < 13; var2++) {
        if (func_ov004_0215eb20(var0, data_ov004_02170854[var2])) {
            data_ov004_021707f1++;
            data_ov004_02170820[data_ov004_02170854[var2] - 1] = var1;
            data_ov004_021707ed++;
            var1++;
        }
    }
}

struct Struct_ov000_02179cdc_2 {
    unsigned char unknown_0_[0x15];
    unsigned char unknown_15_;
};

struct Struct_ov004_02170b90_2 {
    struct Struct_ov000_02179cdc_2 unknown_0_[26];
    unsigned char unknown_23c_;
    unsigned char unknown_23d_;
    unsigned char unknown_23e_;
    unsigned char unknown_23f_;
};

extern struct Struct_ov004_02170b90_2 data_ov004_02170b90[];
extern int gSkillSetDisplayOrder_ov004_0216fe90[] __attribute__((aligned(4)));

// USA: func_ov004_0215ef9c
extern "C" ARM void func_ov004_0215ef9c(int arg0) {
    struct Struct_ov004_02170b90_2* var0 = &data_ov004_02170b90[arg0 ? 0 : 1];
    if (var0->unknown_23f_ <= 1) {
        var0->unknown_23c_ = 0;
        return;
    }
    int var1 = var0->unknown_23c_;
    int var2 = 0;
    if (var1 >= 26) {
        var2 = 3;
    } else {
        int var3 = 0;
        while (var3 < 4) {
            if (--var1 < 0) {
                break;
            }
            if (var0->unknown_0_[gSkillSetDisplayOrder_ov004_0216fe90[var1] - 1].unknown_15_) {
                var3++;
            }
        }
        if (var1 < 0) {
            var2 = 1;
        }
    }
    if (var2 >= 1) {
        int var4 = 0;
        for (int var5 = 0; var5 < 26; var5++) {
            if (var0->unknown_0_[gSkillSetDisplayOrder_ov004_0216fe90[var5] - 1].unknown_15_) {
                var4++;
                if (var4 & 1) {
                    var1 = var5;
                }
            }
        }
        int var6 = 0;
        while (var6 < var2 - 1) {
            if (--var1 < 0) {
                break;
            }
            if (var0->unknown_0_[gSkillSetDisplayOrder_ov004_0216fe90[var1] - 1].unknown_15_) {
                var6++;
            }
        }
        if (var1 < 0) {
            var1 = 0;
        }
    }
    var0->unknown_23c_ = var1;
}

class Struct_ov004_0215f0c0_5 {
public:
    virtual void inline_ov004_0215f0c0_25(); virtual void inline_ov004_0215f0c0_26(); virtual void inline_ov004_0215f0c0_27(); virtual void inline_ov004_0215f0c0_28();
    virtual void inline_ov004_0215f0c0_29(); virtual void inline_ov004_0215f0c0_30(); virtual void inline_ov004_0215f0c0_31();
    virtual void inline_ov004_0215f0c0_32(Vector3i* arg0);
    virtual Vector3i inline_ov004_0215f0c0_33();
    virtual void inline_ov004_0215f0c0_34(); virtual void inline_ov004_0215f0c0_35(); virtual void inline_ov004_0215f0c0_36(); virtual void inline_ov004_0215f0c0_37();
    virtual void inline_ov004_0215f0c0_38(); virtual void inline_ov004_0215f0c0_39(); virtual void inline_ov004_0215f0c0_40(); virtual void inline_ov004_0215f0c0_41();
    virtual void inline_ov004_0215f0c0_42(); virtual void inline_ov004_0215f0c0_43(); virtual void inline_ov004_0215f0c0_44(); virtual void inline_ov004_0215f0c0_45();
    virtual void inline_ov004_0215f0c0_46(); virtual void inline_ov004_0215f0c0_47(); virtual void inline_ov004_0215f0c0_48(); virtual void inline_ov004_0215f0c0_49();
    virtual void inline_ov004_0215f0c0_50(); virtual void inline_ov004_0215f0c0_51(); virtual void inline_ov004_0215f0c0_52(); virtual void inline_ov004_0215f0c0_53();
    virtual void inline_ov004_0215f0c0_54(); virtual void inline_ov004_0215f0c0_55(); virtual void inline_ov004_0215f0c0_56(); virtual void inline_ov004_0215f0c0_57();
    virtual void inline_ov004_0215f0c0(); virtual void inline_ov004_0215f0c0_2(); virtual void inline_ov004_0215f0c0_3(); virtual void inline_ov004_0215f0c0_4();
    virtual void inline_ov004_0215f0c0_5(); virtual void inline_ov004_0215f0c0_6(); virtual void inline_ov004_0215f0c0_7(); virtual void inline_ov004_0215f0c0_8();
    virtual void inline_ov004_0215f0c0_9(); virtual void inline_ov004_0215f0c0_10(); virtual void inline_ov004_0215f0c0_11(); virtual void inline_ov004_0215f0c0_12();
    virtual void inline_ov004_0215f0c0_13(); virtual void inline_ov004_0215f0c0_14(); virtual void inline_ov004_0215f0c0_15(); virtual void inline_ov004_0215f0c0_16();
    virtual void inline_ov004_0215f0c0_17(); virtual void inline_ov004_0215f0c0_18(); virtual void inline_ov004_0215f0c0_19(); virtual void inline_ov004_0215f0c0_20();
    virtual void inline_ov004_0215f0c0_21();
    virtual void inline_ov004_0215f0c0_22(int arg0);
    virtual void inline_ov004_0215f0c0_23();
    virtual void inline_ov004_0215f0c0_24(unsigned short arg0);
    virtual void inline_ov004_0215f770();
    virtual struct Struct_0200fb08* inline_ov004_0215f770_2();

    unsigned char unknown_4_[8];
    unsigned char flags_c_;
    unsigned char unknown_d_[0x13];
    void* pText_20_;
    unsigned char unknown_24_[0x14];
    short stringId_38_;
    unsigned char unknown_3a_[0xa];
    unsigned char fontSize_44_0_ : 4;
};

struct Struct_ov004_0215f0c0 {
    unsigned char unknown_0_[4];
    unsigned short currHP_4_;
};

struct Struct_ov004_0215f0c0_2 {
    unsigned char unknown_0_[0x130];
    struct Struct_ov004_0215f0c0* pStatus_130_;
    void* pName_134_;
};

struct Struct_ov004_0215f0c0_3 {
    unsigned char unknown_0_[0x950];
    int vocation_950_;
};

struct Struct_ov004_0215f0c0_4 {
    unsigned char unknown_0_[0x150];
    struct Struct_ov004_0215f0c0_3* pPartyMemberData_150_;
};

struct Struct_ov004_0215f0c0_6 {
    unsigned char unknown_0_[0x16c];
    unsigned short levels_16c_[13];
    unsigned char revocationCounts_186_[1];
};

struct Struct_ov004_0215f0c0_7 {
    unsigned char unknown_0_[4];
    unsigned short word2_4_;
};

struct Struct_ov004_0215f0c0_8 {
    unsigned char unknown_0_[8];
    struct Struct_ov004_0215f0c0_7* pOAMEntries_8_;
};

struct Struct_ov004_0215f0c0_9 {
    int unknown_0_[3];
};

struct Struct_02000c9c_8;
struct StringList_02072a68_2;

extern "C" int func_020d2ff0(const char*);
extern "C" unsigned char* func_02053c6c(unsigned char* arg0);
extern "C" struct Struct_ov004_0215f0c0_10* FindMenuObject_ov004_0215e47c(void* menu, int id);
extern "C" void* GetMenuObjectSpriteSet_ov023_021fad18(void* object);
extern "C" struct Struct_ov004_0215f0c0_8* GetSpriteSetMetatile_ov004_0215e438(void* spriteSet, int metatileIndex);
extern "C" int GetHaloObject_ov017_021bdbcc(void* gameResources);
extern "C" void* GetWindowTile_020421b0(int tileIndex);
extern "C" unsigned char func_0200fb08(struct Struct_02000c9c_8* arg0);
extern "C" void* GetMenuObjectList_ov011_021849c8(void* menu);
extern "C" Struct_ov004_0215f0c0_5* FindMenuObjectById_ov023_021f6880(void* objectList, int id);
extern "C" int func_ov023_021f6f10(Struct_ov004_0215f0c0_5* arg0);
extern "C" int GetFontForFontSize_02042190(int fontSize);
extern "C" int func_020420e8(void* arg0, int arg1);
extern "C" int HasHaloObject_ov004_0215e460(void);
extern "C" void SetMenuTextLabelStringId_ov004_0215e49c(void*, int, int);
extern "C" struct StringList_02072a68_2* GetMenuObjectStringList_ov023_021fa598(Struct_ov004_0215f0c0_5* object);
extern "C" void InitPartyMemberNoun_020e4bf4(void* noun, int partyMemberIndex);
extern "C" int GetMessageWindow_020421a0(void);
extern "C" void ClearMessageParams_02046380(void* window);
extern "C" void* FindStringInList_02072a68(struct StringList_02072a68_2* stringList, int stringId);
extern "C" void func_02046608(int arg0, int arg1, void* arg2, void* arg3, int arg4, int arg5, unsigned char arg6);
extern "C" void* FindMenuWindow_ov004_0215e4c0(void* menu, int id);
extern "C" void RedrawMenuWindow_ov023_021f809c(void* window, void* menu);

extern int gVocationLevelXOffsetsByLanguage_ov004_0216fe04[];
extern unsigned short data_ov004_0216fdd0[];

// JPN: UpdateAttributesHeader_ov004_0215f0c0 (0215fbc8)
// USA: UpdateAttributesHeader_ov004_0215f0c0
extern "C" ARM void UpdateAttributesHeader_ov004_0215f0c0(void* menu) {
    GameState* gameState = GameState::GetInstance();
    struct Struct_ov004_0215f0c0_2* member = (struct Struct_ov004_0215f0c0_2*)GetPartyMemberBaseByIndex_0200ff1c(gameState, data_ov004_02170804);
    struct Struct_ov004_0215f0c0_6* memberData = (struct Struct_ov004_0215f0c0_6*)func_02053c6c((unsigned char*)member);
    int isDead = 0;
    int colorIndex = 0xf;
    if ((int)member->pStatus_130_->currHP_4_ <= 0) {
        isDead = 1;
    }
    if (isDead) {
        colorIndex = 9;
    }
    struct Struct_ov004_0215f0c0_10* vocationIcon = FindMenuObject_ov004_0215e47c(menu, 0x1f5);
    if (!isDead) {
        void* spriteSetObject = FindMenuObject_ov004_0215e47c(menu, 0x1f4);
        if (spriteSetObject != 0) {
            int vocation;
            void* spriteSet = GetMenuObjectSpriteSet_ov023_021fad18(spriteSetObject);
            int memberIndex = data_ov004_02170804;
            if (memberIndex >= 0) {
                struct Struct_ov004_0215f0c0_4* iconMember = (struct Struct_ov004_0215f0c0_4*)GameState::GetInstance()->GetPartyMemberByIndex(memberIndex);
                if (spriteSet != 0 && iconMember != 0) {
                    struct Struct_ov004_0215f0c0_8* metatile = GetSpriteSetMetatile_ov004_0215e438(spriteSet, 0);
                    struct Struct_ov004_0215f0c0_7* oamEntry;
                    if (metatile != 0 && (oamEntry = metatile->pOAMEntries_8_) != 0) {
                        vocation = iconMember->pPartyMemberData_150_->vocation_950_;
                        int haloObject = GetHaloObject_ov017_021bdbcc(GetGameResources());
                        if (haloObject != 0) {
                            vocation = 0;
                        }
                        int i;
                        unsigned int vramOffset;
                        unsigned char tileIndex = vocation * 4 + 0x28;
                        vramOffset = (unsigned short)(oamEntry->word2_4_ & 0x3ff) << 5;
                        for (i = 0; i < 4; i++, tileIndex++) {
                            void* tile = GetWindowTile_020421b0(tileIndex);
                            CleanInvalidateCacheRange((const void*)(tile), 0x20);
                            LoadToMainObjVRAM(tile, vramOffset, 0x20);
                            CleanCacheRange(tile, 0x20);
                            vramOffset += 0x20;
                        }
                    }
                }
            }
        }
        if (vocationIcon != 0) {
            vocationIcon->flags_c_ &= ~8;
        }
    } else {
        if (vocationIcon != 0) {
            vocationIcon->flags_c_ |= 8;
        }
    }

    unsigned char language = func_0200fb08((struct Struct_02000c9c_8*)gameState);
    void* objectList = GetMenuObjectList_ov011_021849c8(menu);
    Struct_ov004_0215f0c0_5* label = FindMenuObjectById_ov023_021f6880(objectList, 0x7f);
    if (label == 0) {
        return;
    }
    label->inline_ov004_0215f0c0_24(memberData->levels_16c_[data_ov004_021707ea]);

    {
        Struct_ov004_0215f0c0_5* nameLabel = FindMenuObjectById_ov023_021f6880(objectList, 0x7b);
        if (func_ov023_021f6f10(nameLabel) == 8) {
            void* name = nameLabel->pText_20_ = member->pName_134_;
            int nameWidth = 0;
            if (name != 0) {
                nameWidth = func_020420e8(name, GetFontForFontSize_02042190(nameLabel->fontSize_44_0_));
            }
            Vector3i namePosition;
            namePosition = nameLabel->inline_ov004_0215f0c0_33();
            namePosition.x = (0x23 - (nameWidth >> 1)) << 12;
            namePosition.y = 0x2000;
            nameLabel->inline_ov004_0215f0c0_32(&namePosition);
            nameLabel->inline_ov004_0215f0c0_22(colorIndex);
        }
    }
    int revocationCount = memberData->revocationCounts_186_[data_ov004_021707ea];
    if (revocationCount != 0) {
        label = FindMenuObjectById_ov023_021f6880(objectList, 0x7e);
        if (label == 0) {
            return;
        }
        if (func_ov023_021f6f10(label) == 8) {
            label->stringId_38_ = revocationCount + 0x1d3;
            if (revocationCount == 10) {
                label->inline_ov004_0215f0c0_22(0xd);
            } else {
                label->inline_ov004_0215f0c0_22(5);
            }
        }
        label = FindMenuObjectById_ov023_021f6880(objectList, 0x7f);
        if (label != 0) {
            Vector3i levelPosition;
            levelPosition = label->inline_ov004_0215f0c0_33();
            levelPosition.x = (gVocationLevelXOffsetsByLanguage_ov004_0216fe04[language] + 0x72) << 12;
            label->inline_ov004_0215f0c0_32(&levelPosition);
        }
        label = FindMenuObjectById_ov023_021f6880(objectList, 0x7d);
        if (label != 0) {
            label->pText_20_ = (void*)((int)GetGameString((eGameString)(0x3f3)));
        }
    } else {
        label = FindMenuObjectById_ov023_021f6880(objectList, 0x7e);
        if (label != 0) {
            if (func_ov023_021f6f10(label) == 8) {
                label->stringId_38_ = 0x3a;
            }
        }
        label = FindMenuObjectById_ov023_021f6880(objectList, 0x7f);
        if (label != 0) {
            Vector3i levelPosition;
            levelPosition = label->inline_ov004_0215f0c0_33();
            levelPosition.x = (gVocationLevelXOffsetsByLanguage_ov004_0216fe04[language] + 0x72) << 12;
            label->inline_ov004_0215f0c0_32(&levelPosition);
        }
        label = FindMenuObjectById_ov023_021f6880(objectList, 0x7d);
        if (label != 0) {
            label->pText_20_ = (void*)((int)GetGameString((eGameString)(0x3f3)));
        }
    }

    if (HasHaloObject_ov004_0215e460() != 0) {
        SetMenuTextLabelStringId_ov004_0215e49c(menu, 0x7c, 0x201);
    } else {
        SetMenuTextLabelStringId_ov004_0215e49c(menu, 0x7c, data_ov004_021707ea + 0x1e4);
    }

    char* vocationText = data_ov004_02170810;
    memset(vocationText, 0, 0x80);
    unsigned short objectIds[3];
    objectIds[0] = data_ov004_0216fdd0[15];
    objectIds[1] = data_ov004_0216fdd0[16];
    objectIds[2] = data_ov004_0216fdd0[17];

    if (isDead) {
        Struct_ov004_0215f0c0_5* vocationLabel = FindMenuObjectById_ov023_021f6880(objectList, 0x7c);
        if (vocationLabel != 0) {
            Vector3i vocationPosition;
            vocationPosition = vocationLabel->inline_ov004_0215f0c0_33();
            vocationPosition.x = 0x53000;
            vocationPosition.y = 0x2000;
            vocationLabel->inline_ov004_0215f0c0_32(&vocationPosition);
            vocationLabel->inline_ov004_0215f0c0_22(colorIndex);
        }
        Struct_ov004_0215f0c0_5* stringListObject = FindMenuObjectById_ov023_021f6880(objectList, 6);
        if (stringListObject != 0 && func_ov023_021f6f10(stringListObject) == 4) {
            struct StringList_02072a68_2* stringList = GetMenuObjectStringList_ov023_021fa598(stringListObject);
            struct Struct_ov004_0215f0c0_9 noun;
            InitPartyMemberNoun_020e4bf4(&noun, data_ov004_02170804);
            int messageWindow = GetMessageWindow_020421a0();
            ClearMessageParams_02046380((void*)messageWindow);
            *(struct Struct_ov004_0215f0c0_9**)messageWindow = &noun;
            func_02046608(messageWindow, 0, FindStringInList_02072a68(stringList, 0x202), vocationText, 0x1e, 0, 0);
            vocationLabel->pText_20_ = vocationText;
        }
        for (int i = 0; i < 3; i++) {
            Struct_ov004_0215f0c0_5* object = FindMenuObjectById_ov023_021f6880(objectList, objectIds[i]);
            if (object != 0) {
                object->flags_c_ |= 8;
            }
        }
    } else {
        Struct_ov004_0215f0c0_5* vocationLabel = FindMenuObjectById_ov023_021f6880(objectList, 0x7c);
        if (vocationLabel != 0) {
            vocationLabel->inline_ov004_0215f0c0_22(colorIndex);
        }
        for (int i = 0; i < 3; i++) {
            Struct_ov004_0215f0c0_5* object = FindMenuObjectById_ov023_021f6880(objectList, objectIds[i]);
            if (object != 0) {
                object->flags_c_ &= ~8;
            }
        }
    }

    RedrawMenuWindow_ov023_021f809c(FindMenuWindow_ov004_0215e4c0(menu, 5), menu);
}

struct Struct_ov004_0215f6f4;
extern "C" void func_ov023_021f8944(struct Struct_ov004_0215f6f4* arg0, int arg1, int arg2, int arg3);

// USA: SetAttributesPageNumbers_ov004_0215f6f4
extern "C" ARM void SetAttributesPageNumbers_ov004_0215f6f4(void* menu, short page, short pageCount, int isGreyedOut) {
    void* window = FindMenuWindow_ov004_0215e4c0(menu, 3);
    if (window == NULL) return;
    *(short*)((char*)window + 0x104) = page;
    *(short*)((char*)window + 0x106) = pageCount;
    int isSecondPalette = 0;
    unsigned char colorIndex = 0xf;
    if (isGreyedOut != 0) {
        colorIndex = 3;
        isSecondPalette = 1;
    }
    *(unsigned char*)((char*)window + 0x10a) = colorIndex;
    func_ov023_021f8944((struct Struct_ov004_0215f6f4*)window, (int)(long)menu, isSecondPalette, 0);
}

// USA: HasPartyMember_ov004_0215f74c
extern "C" ARM int HasPartyMember_ov004_0215f74c(int menu, int partyMemberIndex) {
	return GetPartyMemberBaseByIndex_0200ff1c(GameState::GetInstance(), partyMemberIndex) != NULL;
}

extern "C" unsigned char GetPartyOrder_020114ec(char* gameState, void* outPartyOrder);
extern "C" int GetEquippedItem_02052df8(struct Struct_ov004_0215f770_3* gameObject, int slot);
extern "C" struct Struct_ov004_0215f770_2* FindItemData_020dedd0(struct Struct_0200fb08* itemTable, int itemId);
extern "C" int func_020100bc(GameState* arg0);
extern "C" void SetCamera_020100c4(GameState* gameState, int camera);
extern "C" void InitFollowCamera_020a2010(void* storage);
extern "C" void SetCameraEye_0202e5c0(struct Struct_ov004_0215f770_4* camera, int x, int y, int z);
extern "C" void SetCameraTarget_0202e5c8(unsigned char* camera, int x, int y, int z);
extern "C" void DisableCameraFollow_020a27a0(void* camera);
extern "C" void ReserveOBJIndices_ov023_021f6bec(void* objectList, int isSubScreen, unsigned int firstIndex, unsigned int count);
extern "C" void func_ov004_0215ee90(void* arg0);
extern "C" void BuildLearnedSkillLists_ov004_0215eb40(void* menu);
extern "C" void LoadPartyMemberColors_020dc7e8(unsigned int destination, int partyMemberIndex);

// USA: OpenAttributesScreen_ov004_0215f770
extern "C" ARM int OpenAttributesScreen_ov004_0215f770(void* menu) {
    unsigned short paletteColor;
    unsigned char partyOrder[4];
    unsigned char equipmentPartyOrder[4];

    GameState* gameState = GameState::GetInstance();
    unsigned char memberCount;
    char* menuTask = (char*)GetGameResources()->unknown_ptr_array_3afc[20];
    data_ov004_02170804 = 0;
    data_ov004_02170804 = *(int*)(menuTask + 0x4c);
    data_ov004_021707ec = 1;
    data_ov004_021707e8 = 0;
    memberCount = GetPartyOrder_020114ec((char*)gameState, partyOrder);
    GameObject* shownMember = GetPartyMemberBaseByIndex_0200ff1c(gameState, data_ov004_02170804);
    if (shownMember == 0) {
        data_ov004_02170804 = 0;
        while (shownMember == 0) {
            shownMember = GetPartyMemberBaseByIndex_0200ff1c(gameState, data_ov004_02170804);
            if (shownMember != 0) {
                break;
            }
            data_ov004_02170804 += 1;
            data_ov004_02170804 %= memberCount;
        }
    }
    *(int*)(menuTask + 0x4c) = data_ov004_02170804;

    data_ov004_021707ea = *(int*)(*(char**)((char*)shownMember + 0x150) + 0x950);
    data_ov004_021707f0 = 0;
    data_ov004_02170854[0] = 0;
    data_ov004_02170854[1] = data_ov004_021707ea;

    unsigned char vocationOrderIndex = 1;
    unsigned char vocationSlot = 2;
    while (vocationSlot < 13) {
        int vocation = data_ov004_0216fe5c[vocationOrderIndex];
        data_ov004_02170854[vocationSlot] = vocation;
        if (data_ov004_021707ea != vocation) {
            vocationSlot++;
            vocationOrderIndex++;
        } else {
            vocationOrderIndex++;
        }
    }

    while (data_ov004_021707ea != data_ov004_02170854[data_ov004_021707f0]) {
        data_ov004_021707f0 += 1;
        data_ov004_021707f0 %= 13;
        if (data_ov004_021707ea == data_ov004_02170854[data_ov004_021707f0]) {
            break;
        }
    }
    data_ov004_021707eb = data_ov004_021707f0;

    data_ov004_021707f2 = 0;
    while (data_ov004_02170804 != partyOrder[data_ov004_021707f2]) {
        data_ov004_021707f2 += 1;
        data_ov004_021707f2 %= (unsigned int)memberCount;
        if (data_ov004_02170804 == partyOrder[data_ov004_021707f2]) {
            break;
        }
    }

    func_ov004_0215ee90(data_ov004_02170b90);
    for (int i = 0; i < 4; i++) {
        data_ov004_02170818[i] = -1;
        data_ov004_02170814[i] = 0;
    }
    for (int i = 0; i < 7; i++) {
        for (int j = 0; j < 4; j++) {
            data_ov004_02170888[i][j] = -1;
        }
    }
    for (int i = 0; i < 12; i++) {
        data_ov004_02170820[i] = 0;
    }
    for (int i = 0; i < 13; i++) {
        if (func_ov004_0215eb20(shownMember, data_ov004_02170854[i])) {
            gUnlockedVocationFlags_ov004_02170838[i] = 1;
        } else {
            gUnlockedVocationFlags_ov004_02170838[i] = 0;
        }
        if (func_ov004_0215eb20(shownMember, data_ov004_0216fe5c[i])) {
            data_ov004_02170845[i] = 1;
        } else {
            data_ov004_02170845[i] = 0;
        }
    }

    data_ov004_021707e9 = 1;
    data_ov004_021707ef = 0x64;
    data_ov004_021707f1 = 0;
    data_ov004_021707ed = 0;
    BuildLearnedSkillLists_ov004_0215eb40(menu);
    func_ov004_0215ef14();

    int shownMemberIndex;
    int slotIndex;
    struct Struct_ov004_0215f770_2* itemData;
    char* itemName;
    int itemId;
    int i;
    int partyPosition;
    GameObject* member;
    GameState* equipmentGameState;
    Struct_ov004_0215f0c0_5* itemTableObject;
    int equipmentMemberCount;
    int memberIndex;
    partyPosition = data_ov004_021707f2;
    shownMemberIndex = data_ov004_02170804;
    equipmentGameState = GameState::GetInstance();
    equipmentMemberCount = GetPartyOrder_020114ec((char*)equipmentGameState, equipmentPartyOrder);
    memberIndex = shownMemberIndex;
    for (i = 0; i < equipmentMemberCount; i++) {
        member = GetPartyMemberBaseByIndex_0200ff1c(equipmentGameState, memberIndex);
        if (member == 0) {
            continue;
        }
        for (slotIndex = 0; slotIndex < 8; slotIndex++) {
            itemId = GetEquippedItem_02052df8((struct Struct_ov004_0215f770_3*)member, data_ov004_0216fdf4[slotIndex]);
            itemData = 0;
            itemTableObject = FindMenuObjectById_ov023_021f6880(GetMenuObjectList_ov011_021849c8(menu), 0x81);
            if (itemTableObject != 0 && func_ov023_021f6f10(itemTableObject) != 0x11) {
                itemData = FindItemData_020dedd0(itemTableObject->inline_ov004_0215f770_2(), itemId);
            }
            if (itemData == 0 && itemId > 0) {
                itemData = &((struct Struct_ov004_0215f770_2*)(*(char**)((char*)member + 0x150) + 0x194))[(unsigned char)data_ov004_0216fe1c[slotIndex]];
            }
            if (itemData == 0) {
                data_ov004_021704a4[slotIndex][memberIndex] = 0;
                if (slotIndex == 0) {
                    data_ov004_02170818[memberIndex] = 0xe;
                }
                data_ov004_02170888[slotIndex][memberIndex] = -1;
            } else {
                itemName = data_ov004_02170800 + (memberIndex * 8 + slotIndex) * 0x80;
                memset(itemName, 0, 0x80);
                func_02046608(GetMessageWindow_020421a0(), 0, itemData->pName_4_, itemName, 0x60, 0, 0);
                data_ov004_02170888[slotIndex][memberIndex] = itemData->itemId_18_;
                data_ov004_021704a4[slotIndex][memberIndex] = itemName;
                if (slotIndex == 0) {
                    int weaponType = itemData->pEquipData_0_->weaponType_0_7_;
                    if (weaponType == 0) {
                        weaponType = 0xe;
                    }
                    data_ov004_02170818[memberIndex] = weaponType;
                }
                if (slotIndex == 1) {
                    data_ov004_02170814[memberIndex] = 0;
                    if (itemData->itemId_18_ != -1) {
                        data_ov004_02170814[memberIndex] = 1;
                    }
                }
            }
        }
        partyPosition = (partyPosition + 1) % equipmentMemberCount;
        memberIndex = equipmentPartyOrder[partyPosition];
        if (memberIndex == shownMemberIndex) {
            break;
        }
    }

    data_ov004_021707f3 = 0;
    data_ov004_021707ee = data_ov004_021707f1;
    LoadPartyMemberColors_020dc7e8(2, (signed char)data_ov004_02170804);
    LoadPartyMemberColors_020dc7e8(5, (signed char)data_ov004_02170804);
    data_ov004_021707f8 = func_020100bc(gameState);
    InitFollowCamera_020a2010(data_ov004_021708c8);
    SetCameraEye_0202e5c0((struct Struct_ov004_0215f770_4*)data_ov004_021708c8, 0xb666, 0xa800, 0x42ccc);
    SetCameraTarget_0202e5c8((unsigned char*)data_ov004_021708c8, 0xb666, 0xa800, 0);
    DisableCameraFollow_020a27a0(data_ov004_021708c8);
    SetCamera_020100c4(gameState, (int)data_ov004_021708c8);
    FindMenuObject_ov004_0215e47c(menu, 9)->flags_c_ |= 0x80;
    paletteColor = 0x18c6;
    CleanInvalidateCacheRange((const void*)(&paletteColor), 2);
    host_menu_ink(&paletteColor, 3);
    LoadToSubBGStandardPalette(&paletteColor, 2, 2);
    CleanCacheRange(&paletteColor, 2);

    struct Struct_ov004_0215f0c0_10* vocationIcon = FindMenuObject_ov004_0215e47c(menu, 0x1f5);
    void* objectList = GetMenuObjectList_ov011_021849c8(menu);
    if (vocationIcon != 0 && objectList != 0) {
        void* spriteSetObject = FindMenuObjectById_ov023_021f6880(objectList, 0x1f4);
        if (vocationIcon != 0 && spriteSetObject != 0) {
            vocationIcon->firstOBJIndex_24_ = 0x7e;
            unsigned short* metatileOAMCount = (unsigned short*)GetSpriteSetMetatile_ov004_0215e438(GetMenuObjectSpriteSet_ov023_021fad18(spriteSetObject), vocationIcon->metatileIndex_22_);
            ReserveOBJIndices_ov023_021f6bec(objectList, 0, vocationIcon->firstOBJIndex_24_, *metatileOAMCount);
        }
    }
    return 0;
}


