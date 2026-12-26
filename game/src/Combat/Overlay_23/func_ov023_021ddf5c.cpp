#include <globaldefs.h>
#include "Resource/StringList.h"

struct Struct_0201099c_3;
struct Struct_ov023_021db45c;
struct Struct_ov023_021dbb34;
struct Struct_ov023_021dbc58_2;
struct Layout_ov023_021e257c;

extern "C" void InitTextWindow_0204c684(void* textWindow);
extern "C" int func_ov023_021ddc34(void* arg0, short arg1, short arg2, short arg3, short arg4);
extern "C" void MoveTextWindowToLayoutGroup_ov023_021db45c(void* layout, struct Struct_ov023_021db45c* textWindow, int groupId, short* outGroupX, short* outGroupY);
extern "C" void* FindLayoutGroup_ov023_021db4e4(void* layout, int groupId);
extern "C" void __clear(void* arg0, int arg1);
extern "C" void func_ov023_021dbb34(void* arg0, struct Struct_ov023_021dbb34* arg1);
extern "C" void GetEquipStatValues_ov023_021dbc58(void*, Struct_ov023_021dbc58_2*, int);
extern "C" void SetLayoutGroupText_ov023_021e23d0(void* layout, int groupId, int text, unsigned char fontSize, unsigned char colorIndex);
extern "C" void GetLayoutGroupFirstElementPosition_ov023_021e2bdc(void* layout, int groupId, short* outX, short* outY);
extern "C" void func_0204f41c(void* arg0, short arg1, short arg2, int arg3, int arg4, int arg5, short* arg6, short* arg7, int arg8);
extern "C" void func_ov023_021db3c0(void* arg0, int arg1, short arg2, float arg3, unsigned char arg4);
extern "C" void SetLayoutGroupNumber_ov023_021e24b0(void* layout, int groupId, int number, unsigned char fontSize, unsigned char colorIndex, unsigned char isRightAligned, unsigned char digitCount, unsigned char hasPlusSign, unsigned char isZeroPadded);
extern "C" void DrawLayoutElements_ov023_021e257c(void* layout);
extern "C" void* SetLayoutGroupPosition_ov023_021db544(void* layout, void* groupId, int x, int y);
extern "C" int GetItemDataId_020de56c(void* itemData);
extern "C" int IsItemEquippedByPartyMember_020dd718(int memberIndex, int itemId);
extern "C" int GetEquipRestrictions_020dd4c4(int memberIndex, void* item);
extern "C" int LoadTextWindowToItemInfoPanelBG_ov023_021ddc98(void* textWindow, int characterDataOffset, unsigned short paletteIndex, int isMainBG1);
extern "C" long labs(long);

struct Struct_ov023_021ff9e0_11 {
    int unknown_0_;
    int characterDataBuffer_4_;
    int unknown_8_;
    int paletteIndex_c_;
    int unknown_10_;
    struct Struct_0201099c_3* pStringList_14_;
};

extern struct Struct_ov023_021ff9e0_11 data_ov023_021ff9e0;

extern const short gItemStatRowElementIds_ov023_021fd5be[];
extern const short gItemStatNameElementIds_ov023_021fd5c6[];
extern const short data_ov023_021fd5ce[];
extern const short data_ov023_021fd5d6[];
extern const short data_ov023_021fd5de[];
extern const short gEquippedItemStatNameElementIds_ov023_021fd5e6[];
extern const short data_ov023_021fd5ee[];
extern const short data_ov023_021fd5f6[];
extern const short gCompareStatRowElementIds_ov023_021fd5fe[];
extern const short gCompareStatNameElementIds_ov023_021fd606[];
extern const short gCompareCurrentStatElementIds_ov023_021fd60e[];
extern const short gCompareArrowElementIds_ov023_021fd616[];
extern const short gCompareNewStatElementIds_ov023_021fd61e[];

struct Struct_ov023_021ddf5c {
    int unknown_0_;
    int unknown_4_;
    int attack_8_0_ : 10;
    int defense_9_2_ : 10;
    unsigned int mpAbsorptionRate_a_4_ : 10;
    unsigned int blockChance_c_0_ : 10;
    unsigned int evasionChance_d_2_ : 10;
    unsigned int unknown_e_4_ : 12;
    int deftness_10_0_ : 10;
    int agility_11_2_ : 10;
    int magicalMight_12_4_ : 10;
    int magicalMending_14_0_ : 10;
    int maxHP_15_2_ : 10;
    int maxMP_16_4_ : 10;
};

struct Struct_ov023_021ddf5c_2 {
    struct Struct_ov023_021ddf5c* pEquipData_0_;
    int unknown_4_;
    unsigned int category_8_0_ : 4;
};

struct Struct_ov023_021ddf5c_3 {
    char unknown_0_[0x16];
    unsigned char flags_16_;
};

struct Struct_ov023_021ddf5c_4 {
    char unknown_0_[0x4c];
    struct Struct_ov023_021ddf5c_2* pItemData_4c_;
    char unknown_50_[0xcc - 0x50];
    char layout_cc_[4];
    void* pTextWindow_d0_;
    char unknown_d4_[0xde - 0xd4];
    short unknown_de_;
    char unknown1_e0_[0x75c - 0xe0];

    int characterDataOffset_75c_;
    char unknown_760_[0x768 - 0x760];
    int statsCharacterDataOffset_768_;
    int statsCharacterDataSize_76c_;
    char unknown_770_[0x77a - 0x770];
    signed char memberIndex_77a_;
};

#define SetEntryOn(obj, key) do {     struct Struct_ov023_021ddf5c_3* e_ = (struct Struct_ov023_021ddf5c_3*)FindLayoutGroup_ov023_021db4e4((obj)->layout_cc_, (key));     if (e_) e_->flags_16_ |= 1; } while (0)

#define SetEntryOff(obj, key) do {     struct Struct_ov023_021ddf5c_3* e_ = (struct Struct_ov023_021ddf5c_3*)FindLayoutGroup_ov023_021db4e4((obj)->layout_cc_, (key));     if (e_) e_->flags_16_ &= ~1; } while (0)

#define FlushList(obj, buf) do {     if (data_ov023_021ff9e0.characterDataBuffer_4_) {         (obj)->pTextWindow_d0_ = (buf);         (obj)->unknown_de_ = 1;         DrawLayoutElements_ov023_021e257c((obj)->layout_cc_);     } } while (0)

// USA: DrawItemInfoPanelStats_ov023_021ddf5c
extern "C" ARM void DrawItemInfoPanelStats_ov023_021ddf5c(struct Struct_ov023_021ddf5c_4* panel) {
    char textWindow[0xe0];
    unsigned char i;
    InitTextWindow_0204c684(textWindow);
    if (!func_ov023_021ddc34(textWindow, 0, 0, 0x14, 9)) return;

    if (panel->memberIndex_77a_ < 0) {
        short rowGroupId;
        int statStringId;
        float statValue;
        short valueGroupId;
        short minusSignGroupId;
        int absoluteValue;
        unsigned char statCount;
        struct Struct_ov023_021ddf5c_2* itemData = panel->pItemData_4c_;
        short valueY, valueX;
        short textHeight, textWidth;
        short groupY, groupX;
        MoveTextWindowToLayoutGroup_ov023_021db45c(panel->layout_cc_, (struct Struct_ov023_021db45c*)textWindow, 0xb, &groupX, &groupY);
        SetEntryOn(panel, 0xb);
        SetEntryOn(panel, 0x2d);
        SetEntryOff(panel, 0x2e);
        SetEntryOff(panel, 0x2c);
        float shownValues[6];
        float itemStats[12];
        unsigned char shownStatIndices[6];
        __clear(itemStats, 0x30);
        __clear(shownStatIndices, 6);
        func_ov023_021dbb34(itemData, (struct Struct_ov023_021dbb34*)itemStats);
        statCount = 0;
        __clear(shownValues, 0x18);
        for (i = 0; i < 12; i++) {
            if (itemStats[i] != 0.0f) {
                shownValues[statCount] = itemStats[i];
                shownStatIndices[statCount] = i;
                statCount++;
                if (statCount >= 4) break;
            }
        }
        for (i = 0; i < 4; i++) {
            rowGroupId = gItemStatRowElementIds_ov023_021fd5be[i];
            if (i < statCount) {
                SetEntryOn(panel, rowGroupId);
                SetEntryOn(panel, gItemStatNameElementIds_ov023_021fd5c6[i]);
                SetEntryOff(panel, data_ov023_021fd5ce[i]);
            } else {
                SetEntryOff(panel, rowGroupId);
                SetEntryOff(panel, gItemStatNameElementIds_ov023_021fd5c6[i]);
                SetEntryOff(panel, data_ov023_021fd5ce[i]);
            }
        }
        for (i = 0; i < statCount; i++) {
            statValue = shownValues[i];
            statStringId = (short)(shownStatIndices[i] + 12);
            SetLayoutGroupText_ov023_021e23d0(panel->layout_cc_, gItemStatNameElementIds_ov023_021fd5c6[i], ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(statStringId)), 10, 0xf);
            valueGroupId = data_ov023_021fd5d6[i];
            GetLayoutGroupFirstElementPosition_ov023_021e2bdc(panel->layout_cc_, valueGroupId, &valueX, &valueY);
            switch (statStringId) {
            case 14:
            case 15:
            case 16:
            case 17:
                if (data_ov023_021ff9e0.characterDataBuffer_4_) {
                    func_0204f41c(textWindow, valueX + 1, valueY, ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(0x1a)), 8, 0xf, &textWidth, &textHeight, 0);



                    func_ov023_021db3c0(textWindow, valueX, valueY, statValue, 0xf);



                }
                SetEntryOff(panel, valueGroupId);
                break;
            default:
                if (statValue < 0.0f) {
                    minusSignGroupId = data_ov023_021fd5ce[i];
                    SetEntryOn(panel, minusSignGroupId);
                    SetLayoutGroupText_ov023_021e23d0(panel->layout_cc_, minusSignGroupId, ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(0x19)), 8, 0xf);
                }
                absoluteValue = labs((int)statValue);
                SetLayoutGroupNumber_ov023_021e24b0(panel->layout_cc_, data_ov023_021fd5d6[i], absoluteValue, 8, 0xf, 1, 3, 0, 0);
                SetEntryOn(panel, data_ov023_021fd5d6[i]);
                break;
            }
        }
        FlushList(panel, textWindow);
        SetLayoutGroupPosition_ov023_021db544(panel->layout_cc_, (void*)0xb, groupX, groupY);
        SetEntryOff(panel, 0xb);
    } else if (IsItemEquippedByPartyMember_020dd718(panel->memberIndex_77a_, GetItemDataId_020de56c(panel->pItemData_4c_))) {
        short rowGroupId;
        int statStringId;
        float statValue;
        short valueGroupId;
        int absoluteValue;
        short equippedMarkGroupId;
        unsigned char statCount;
        int memberIndex = panel->memberIndex_77a_;
        struct Struct_ov023_021ddf5c_2* itemData = panel->pItemData_4c_;
        short valueY, valueX;
        short textHeight, textWidth;
        short groupY, groupX;
        MoveTextWindowToLayoutGroup_ov023_021db45c(panel->layout_cc_, (struct Struct_ov023_021db45c*)textWindow, 0xb, &groupX, &groupY);
        SetEntryOn(panel, 0xb);
        SetEntryOn(panel, 0x2d);
        SetEntryOff(panel, 0x2e);
        SetEntryOff(panel, 0x2c);
        float shownValues[6];
        float itemStats[12];
        float currentStats[12];
        unsigned char shownStatIndices[6];
        __clear(currentStats, 0x30);
        __clear(itemStats, 0x30);
        __clear(shownStatIndices, 6);
        GetEquipStatValues_ov023_021dbc58((void*)memberIndex, (Struct_ov023_021dbc58_2*)currentStats, (int)0);
        func_ov023_021dbb34(itemData, (struct Struct_ov023_021dbb34*)itemStats);
        statCount = 0;
        __clear(shownValues, 0x18);
        for (i = 0; i < 12; i++) {
            int isShown = 0;
            if (i == 3 && itemData->category_8_0_ == 1) {
                if (currentStats[3]) isShown = 1;
            }
            if (isShown || itemStats[i] != 0.0f) {
                shownValues[statCount] = currentStats[i];
                shownStatIndices[statCount] = i;
                statCount++;
                if (statCount >= 4) break;
            }
        }
        for (i = 0; i < 4; i++) {
            rowGroupId = data_ov023_021fd5de[i];
            if (i < statCount) {
                SetEntryOn(panel, rowGroupId);
                SetEntryOn(panel, gEquippedItemStatNameElementIds_ov023_021fd5e6[i]);
                SetEntryOn(panel, data_ov023_021fd5ee[i]);
            } else {
                SetEntryOff(panel, rowGroupId);
                SetEntryOff(panel, gEquippedItemStatNameElementIds_ov023_021fd5e6[i]);
                SetEntryOff(panel, data_ov023_021fd5ee[i]);
            }
        }
        for (i = 0; i < statCount; i++) {
            statValue = shownValues[i];
            statStringId = (short)(shownStatIndices[i] + 12);
            SetLayoutGroupText_ov023_021e23d0(panel->layout_cc_, gEquippedItemStatNameElementIds_ov023_021fd5e6[i], ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(statStringId)), 10, 0xf);
            valueGroupId = data_ov023_021fd5f6[i];
            GetLayoutGroupFirstElementPosition_ov023_021e2bdc(panel->layout_cc_, valueGroupId, &valueX, &valueY);
            switch (statStringId) {
            case 14:
            case 15:
            case 16:
            case 17:
                if (data_ov023_021ff9e0.characterDataBuffer_4_) {
                    func_0204f41c(textWindow, valueX + 1, valueY, ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(0x1a)), 8, 0xf, &textWidth, &textHeight, 0);



                    func_ov023_021db3c0(textWindow, valueX, valueY, statValue, 0xf);



                }
                SetEntryOff(panel, valueGroupId);
                break;
            default:
                absoluteValue = labs((int)statValue);
                SetLayoutGroupNumber_ov023_021e24b0(panel->layout_cc_, data_ov023_021fd5f6[i], absoluteValue, 8, 0xf, 1, 3, 0, 0);
                SetEntryOn(panel, data_ov023_021fd5f6[i]);
                break;
            }
            equippedMarkGroupId = data_ov023_021fd5ee[i];
            SetEntryOn(panel, equippedMarkGroupId);
            SetLayoutGroupText_ov023_021e23d0(panel->layout_cc_, equippedMarkGroupId, ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(0x22)), 8, 0xf);
        }
        FlushList(panel, textWindow);
        SetLayoutGroupPosition_ov023_021db544(panel->layout_cc_, (void*)0xb, groupX, groupY);
        SetEntryOff(panel, 0xb);
    } else if (!GetEquipRestrictions_020dd4c4(panel->memberIndex_77a_, panel->pItemData_4c_)) {
        short rowGroupId;
        unsigned char statIndex;
        short statStringId;
        short currentValueGroupId;
        float currentValue;
        float candidateValue;
        unsigned char colorIndex;
        short candidateValueGroupId;
        int absoluteValue;
        unsigned char statCount;
        struct Struct_ov023_021ddf5c_2* itemData = panel->pItemData_4c_;
        int memberIndex = panel->memberIndex_77a_;
        short valueY, valueX;
        short textHeight, textWidth;
        short groupY, groupX;
        MoveTextWindowToLayoutGroup_ov023_021db45c(panel->layout_cc_, (struct Struct_ov023_021db45c*)textWindow, 0xb, &groupX, &groupY);
        SetEntryOn(panel, 0xb);
        SetEntryOff(panel, 0x2d);
        SetEntryOn(panel, 0x2e);
        SetEntryOff(panel, 0x2c);
        unsigned char isStatShown[12];
        float candidateStats[12];
        float currentStats[12];
        __clear(currentStats, 0x30);
        GetEquipStatValues_ov023_021dbc58((void*)memberIndex, (Struct_ov023_021dbc58_2*)currentStats, (int)0);
        __clear(candidateStats, 0x30);
        GetEquipStatValues_ov023_021dbc58((void*)memberIndex, (Struct_ov023_021dbc58_2*)candidateStats, (int)itemData);
        struct Struct_ov023_021ddf5c* equipData = 0;
        __clear(isStatShown, 0xc);
        if (itemData && GetItemDataId_020de56c(itemData) > 0) equipData = itemData->pEquipData_0_;
        if (equipData) {
            if (equipData->attack_8_0_) isStatShown[0] = 1;
            if (equipData->defense_9_2_) isStatShown[1] = 1;
            if ((float)equipData->mpAbsorptionRate_a_4_ / 10.0f != 0.0f) isStatShown[2] = 1;
            if ((float)equipData->blockChance_c_0_ / 10.0f != 0.0f) isStatShown[3] = 1;
            if ((float)equipData->evasionChance_d_2_ / 10.0f != 0.0f) isStatShown[4] = 1;
            if (equipData->deftness_10_0_) isStatShown[6] = 1;
            if (equipData->agility_11_2_) isStatShown[7] = 1;
            if (equipData->magicalMight_12_4_) isStatShown[8] = 1;
            if (equipData->magicalMending_14_0_) isStatShown[9] = 1;
            if (equipData->maxHP_15_2_) isStatShown[10] = 1;
            if (equipData->maxMP_16_4_) isStatShown[11] = 1;
            if (itemData->category_8_0_ == 1) {
                if (currentStats[3] || candidateStats[3]) isStatShown[3] = 1;
            }
        }
        unsigned char shownStatIndices[6];
        __clear(shownStatIndices, 6);
        statCount = 0;
        for (i = 0; i < 12; i++) {
            if (isStatShown[i] || currentStats[i] - candidateStats[i] != 0.0f) {
                shownStatIndices[statCount] = i;
                statCount++;
                if (statCount >= 4) break;
            }
        }
        for (statIndex = 0; statIndex < 4; statIndex++) {
            rowGroupId = gCompareStatRowElementIds_ov023_021fd5fe[statIndex];
            if (statIndex < statCount) {
                SetEntryOn(panel, rowGroupId);
                SetEntryOn(panel, gCompareStatNameElementIds_ov023_021fd606[statIndex]);
            } else {
                SetEntryOff(panel, rowGroupId);
                SetEntryOff(panel, gCompareStatNameElementIds_ov023_021fd606[statIndex]);
            }
        }
        for (i = 0; i < statCount; i++) {
            statIndex = shownStatIndices[i];
            statStringId = statIndex + 12;
            SetLayoutGroupText_ov023_021e23d0(panel->layout_cc_, gCompareStatNameElementIds_ov023_021fd606[i], ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(statStringId)), 10, 0xf);
            currentValueGroupId = gCompareCurrentStatElementIds_ov023_021fd60e[i];
            GetLayoutGroupFirstElementPosition_ov023_021e2bdc(panel->layout_cc_, currentValueGroupId, &valueX, &valueY);
            currentValue = currentStats[statIndex];
            switch (statStringId) {
            case 14:
            case 15:
            case 16:
            case 17:
                if (data_ov023_021ff9e0.characterDataBuffer_4_) {
                    func_0204f41c(textWindow, valueX + 1, valueY, ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(0x1a)), 8, 0xf, &textWidth, &textHeight, 0);



                    func_ov023_021db3c0(textWindow, valueX, valueY, currentValue, 0xf);



                }
                SetEntryOff(panel, currentValueGroupId);
                break;
            default:
                absoluteValue = labs((int)currentValue);
                SetLayoutGroupNumber_ov023_021e24b0(panel->layout_cc_, gCompareCurrentStatElementIds_ov023_021fd60e[i], absoluteValue, 8, 0xf, 1, 3, 0, 0);
                SetEntryOn(panel, gCompareCurrentStatElementIds_ov023_021fd60e[i]);
                break;
            }
            SetLayoutGroupText_ov023_021e23d0(panel->layout_cc_, gCompareArrowElementIds_ov023_021fd616[i], ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(0x20)), 8, 0xf);
            candidateValue = candidateStats[statIndex];
            colorIndex = 9;
            if (currentValue == candidateValue) colorIndex = 0xf;
            else if (currentValue < candidateValue) colorIndex = 5;
            candidateValueGroupId = gCompareNewStatElementIds_ov023_021fd61e[i];
            GetLayoutGroupFirstElementPosition_ov023_021e2bdc(panel->layout_cc_, candidateValueGroupId, &valueX, &valueY);
            switch (statStringId) {
            case 14:
            case 15:
            case 16:
            case 17:
                if (data_ov023_021ff9e0.characterDataBuffer_4_) {
                    func_0204f41c(textWindow, valueX + 1, valueY, ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(0x1a)), 8, colorIndex, &textWidth, &textHeight, 0);

                    func_ov023_021db3c0(textWindow, valueX, valueY, candidateValue, colorIndex);

                }
                SetEntryOff(panel, candidateValueGroupId);
                break;
            default:
                absoluteValue = labs((int)candidateValue);
                SetLayoutGroupNumber_ov023_021e24b0(panel->layout_cc_, gCompareNewStatElementIds_ov023_021fd61e[i], absoluteValue, 8, colorIndex, 1, 3, 0, 0);
                SetEntryOn(panel, gCompareNewStatElementIds_ov023_021fd61e[i]);
                break;
            }
        }
        FlushList(panel, textWindow);
        SetLayoutGroupPosition_ov023_021db544(panel->layout_cc_, (void*)0xb, groupX, groupY);
        SetEntryOff(panel, 0xb);
    } else {
        short groupY, groupX;
        MoveTextWindowToLayoutGroup_ov023_021db45c(panel->layout_cc_, (struct Struct_ov023_021db45c*)textWindow, 0xb, &groupX, &groupY);
        SetEntryOn(panel, 0xb);
        SetEntryOn(panel, 0x2c);
        {
            struct Struct_ov023_021ddf5c_3* group = (struct Struct_ov023_021ddf5c_3*)FindLayoutGroup_ov023_021db4e4(panel->layout_cc_, 0x2c);
            if (group) group->flags_16_ |= 8;
        }

        SetLayoutGroupText_ov023_021e23d0(panel->layout_cc_, 0x2c, ((int)((StringList*)(data_ov023_021ff9e0.pStringList_14_))->GetString(0x21)), 10, 0xf);
        SetEntryOff(panel, 0xa);
        SetEntryOff(panel, 0xc);
        SetEntryOff(panel, 0xd);
        SetEntryOff(panel, 0xe);
        SetEntryOff(panel, 0x2d);
        SetEntryOff(panel, 0x2e);
        FlushList(panel, textWindow);
        SetLayoutGroupPosition_ov023_021db544(panel->layout_cc_, (void*)0xb, groupX, groupY);
        SetEntryOff(panel, 0xb);
    }

    if (panel->statsCharacterDataOffset_768_) {
        LoadTextWindowToItemInfoPanelBG_ov023_021ddc98(textWindow, panel->statsCharacterDataOffset_768_, (unsigned short)data_ov023_021ff9e0.paletteIndex_c_, 0);
    } else {
        int characterDataSize = LoadTextWindowToItemInfoPanelBG_ov023_021ddc98(textWindow, panel->characterDataOffset_75c_, (unsigned short)data_ov023_021ff9e0.paletteIndex_c_, 0);
        panel->statsCharacterDataOffset_768_ = panel->characterDataOffset_75c_;
        panel->statsCharacterDataSize_76c_ = characterDataSize;
        panel->characterDataOffset_75c_ = panel->characterDataOffset_75c_ + characterDataSize;
    }
}
