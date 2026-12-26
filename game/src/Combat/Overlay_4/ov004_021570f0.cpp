#include "host.h"
#include <globaldefs.h>
#include "std_library_functions.h"
#include "NitroSDK/Matrix.h"
#include "Filesystem/BackgroundLoader.h"
#include "GameState/GameState.h"
#include "Memory/SafeAllocator.h"
#include "Resource/GameResources.h"
#include "NitroSDK/Memory.h"
#include "Combat/Main/MessageSlotTable.h"
#include "Resource/FontBankLoader.h"
#include "World/ZoneLootableRecord.h"
extern unsigned char g_fileScratchSpace[0x30000] __attribute__((aligned(4)));
#include "Filesystem/FileIO.h"
#include "Resource/Brightness.h"
#include "Graphics/SPRSprite.h"
#include "Graphics/TextureArena.h"
#include "Resource/GameStrings.h"
#include "Resource/StringList.h"





#define R(j, u) (u)

unsigned char* data_ov004_021707e0;
int data_ov004_021707e4;

// USA: func_ov004_021570f0
extern "C" ARM signed char func_ov004_021570f0(int arg0) {
    if (arg0 < 0) return -1;
    char* var0 = ((char*)data_ov004_021707e0);
    short var1 = *(short*)(var0 + 0x3a);
    if (arg0 >= var1) return -1;
    return (signed char)(*(short*)(var0 + arg0 * 2 + 0x32));
}


extern "C" void* func_ov004_02156e68(void*, int);
extern "C" int func_ov023_021f6f10(void*);
struct MenuObject_ov004_02153978;
extern "C" unsigned int GetMenuObjectId_ov023_021f6f08(struct MenuObject_ov004_02153978* object);
extern "C" signed char func_ov004_021570f0(int arg0);

// USA: GetSelectedDQVCMemberIndex_ov004_02157128
extern "C" ARM signed char GetSelectedDQVCMemberIndex_ov004_02157128(void* menu) {
    void* cursorObject = func_ov004_02156e68(menu, 0x5f);
    if (!cursorObject) {
        return (signed char)(*(short*)(data_ov004_021707e0 + 0x3c));
    }

    if (func_ov023_021f6f10(cursorObject) != 8) {
        return 0;
    }

    int row = 0;
    unsigned int objectId = GetMenuObjectId_ov023_021f6f08((struct MenuObject_ov004_02153978*)cursorObject);
    switch (objectId) {
        case 0x322: row = 0; break;
        case 0x323: row = 1; break;
        case 0x324: row = 2; break;
        case 0x325: row = 3; break;
        case 0x326: row = 4; break;
        case 0x327: return -1;
        default: break;
    }
    return func_ov004_021570f0(row);
}

#undef func_ov023_021f6f10
#undef func_ov023_021f6f10

// USA: IsDQVCSaleEquipmentBagShown_ov004_021571d8
extern "C" ARM int IsDQVCSaleEquipmentBagShown_ov004_021571d8(int menu) {
    if (((int)func_ov004_02156e68((void*)menu, 0x65)) != 0) {
        return 1;
    }
    return 0;
}


extern "C" int rand(void);

struct Struct_ov004_021571f4 { int unknown_0_, unknown_4_, unknown_8_; };

class Struct_ov004_021571f4_2 {
public:
    virtual void inline_ov004_021571f4(); virtual void inline_ov004_021571f4_2(); virtual void inline_ov004_021571f4_3(); virtual void inline_ov004_021571f4_4();
    virtual void inline_ov004_021571f4_5(); virtual void inline_ov004_021571f4_6(); virtual void inline_ov004_021571f4_7();
    virtual void inline_ov004_021571f4_8(const Struct_ov004_021571f4* arg0);
};

struct Struct_ov004_021571f4_3 {
    char unknown_0_[0x1c];
    unsigned char unknown_1c_[12];
    int unknown_28_;
};

extern "C" void* GetMenuObjectList_ov011_021849c8(void*);
extern "C" void* FindMenuObjectById_ov023_021f6880(void**, int);
extern "C" int func_ov023_021f6f10(void*);
extern "C" void StartMenuObjectMove_ov023_021fa078(void* objectMover, void* menu, unsigned short objectId, Struct_ov004_021571f4* targetPosition, int maxSpeed, int acceleration);

// USA: func_ov004_021571f4
extern "C" ARM void func_ov004_021571f4(void* arg0, int arg1) {
    int var0 = arg1 - ((Struct_ov004_021571f4_3*)data_ov004_021707e0)->unknown_28_;
    if (var0 == 0) return;

    for (int var1 = 0; var1 < var0; var1++) {
        int var2 = rand() % 12;
        Struct_ov004_021571f4_3* var3 = ((Struct_ov004_021571f4_3*)data_ov004_021707e0);
        while (var3->unknown_1c_[var2] >= 10) {
            var2 = (var2 + 1) % 12;
        }
        var3->unknown_1c_[var2]++;

        Struct_ov004_021571f4_3* var4 = ((Struct_ov004_021571f4_3*)data_ov004_021707e0);
        int var5 = var4->unknown_1c_[var2];
        int var6 = var4->unknown_28_ + 0x578 + var1;

        Struct_ov004_021571f4_2* var7 = ((Struct_ov004_021571f4_2*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(arg0)), var6));
        if (var7 == 0 || func_ov023_021f6f10(var7) != 0) {
            var7 = 0;
        }
        if (!var7) return;

        Struct_ov004_021571f4 var8;
        var8.unknown_0_ = (var2 * 21) << 12;
        var8.unknown_4_ = (var5 * -19) << 12;
        var8.unknown_8_ = 0;
        var7->inline_ov004_021571f4_8(&var8);

        Struct_ov004_021571f4 var9;
        var9.unknown_0_ = (var2 * 21) << 12;
        var9.unknown_4_ = (0xc0 - var5 * 19) << 12;
        var9.unknown_8_ = 0;

        void* var10 = ((Struct_ov004_021571f4_2*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(arg0)), 0xffff));
        if (!var10) return;
        StartMenuObjectMove_ov023_021fa078(var10, arg0, var6, &var9, 0xd000, 0xd000);
    }
    ((Struct_ov004_021571f4_3*)data_ov004_021707e0)->unknown_28_ = arg1;
}

#undef data_ov015_02193d14
#undef data_ov015_02193d2c
#undef data_ov015_02193d38
#undef data_ov027_021dd8e0
#undef UpdateChurchMenuLoad_ov003_021594c4
#undef func_ov014_0218854c
#undef func_ov014_021885bc

struct StringListEntry_02072a68 { short id_0_; void* pText_4_; };
struct StringList_02072a68_2 { struct StringListEntry_02072a68* unknown_0_; short capacity_4_; };
extern "C" void* FindStringInList_02072a68(struct StringList_02072a68_2*, int);
extern "C" int FindMenuStringList_ov004_02157018(void*, int);
extern "C" int GetMessageWindow_020421a0(void);
extern "C" void ClearMessageParams_02046380(void* window);
struct MessageWindow_020465c0;
extern "C" void SetMessageNumber_020465c0(struct MessageWindow_020465c0* window, int index, int number);

// USA: func_ov004_02157374
extern "C" ARM void func_ov004_02157374(void* arg0, int arg1, int arg2, char* arg3, unsigned char arg4) {
    if (arg1 <= 0) return;

    struct StringList_02072a68_2* var0 = (struct StringList_02072a68_2*)FindMenuStringList_ov004_02157018(arg0, 4);
    int var1 = 0;
    const char* var2;

    if ((arg1 >= 0x4e20 && arg1 <= 0x4e84) ||
        (arg1 >= 0x4e86 && arg1 <= 0x4e8b) ||
        (arg1 == 0x4e8d) ||
        (arg1 >= 0x4e8f && arg1 <= 0x5207) ||
        (arg1 >= 0xcb24 && arg1 <= 0xcb29) ||
        (arg1 >= 0xcb2d && arg1 < 0xcb84) ||
        (arg1 >= 0xcb88 && arg1 <= 0xcb8d) ||
        (arg1 >= 0xcb91 && arg1 < 0xcbe8) ||
        (arg1 >= 0xcbec && arg1 <= 0xcbf1) ||
        (arg1 >= 0xcbf5 && arg1 < 0xccb0) ||
        (arg1 >= 0xcf08 && arg1 < 0xd034)) {
        var2 = (const char*)FindStringInList_02072a68(var0, 0x64);
    } else if ((arg1 == 0x4e85) || (arg1 >= 0x59d8 && arg1 < 0x5dc0)) {
        var2 = (const char*)FindStringInList_02072a68(var0, 0x65);
    } else if (arg1 == 0x4e8c) {
        var2 = (const char*)FindStringInList_02072a68(var0, 0x66);
    } else if (arg1 == 0x4e8e) {
        var2 = (const char*)FindStringInList_02072a68(var0, 0x67);
    } else if (arg1 >= 0xc800 && arg1 < 0xc864) {
        var2 = (const char*)FindStringInList_02072a68(var0, 0x68);
    } else if (arg1 >= 0xc350 && arg1 < 0xc3b4) {
        var2 = (const char*)FindStringInList_02072a68(var0, 0x69);
    } else if ((arg1 >= 0xc738 && arg1 <= 0xc79e) ||
               (arg1 >= 0xc7a0 && arg1 < 0xc800) ||
               (arg1 >= 0xc864 && arg1 < 0xc8c8)) {
        var2 = (const char*)FindStringInList_02072a68(var0, 0x6a);
    } else if (arg1 == 0xc79f) {
        var2 = (const char*)FindStringInList_02072a68(var0, 0x6a);
    } else if ((arg1 >= 0xcb20 && arg1 <= 0xcb23) ||
               (arg1 >= 0xcb2a && arg1 <= 0xcb2c) ||
               (arg1 >= 0xcb84 && arg1 <= 0xcb87) ||
               (arg1 >= 0xcb8e && arg1 <= 0xcb90) ||
               (arg1 >= 0xcbe8 && arg1 <= 0xcbeb) ||
               (arg1 >= 0xcbf2 && arg1 <= 0xcbf4) ||
               (arg1 >= 0xccb0 && arg1 <= 0xccb3) ||
               (arg1 >= 0xccba && arg1 <= 0xccbc) ||
               (arg1 >= 0xcd14 && arg1 <= 0xcd17) ||
               (arg1 >= 0xcd1e && arg1 <= 0xcd20) ||
               (arg1 >= 0xcddc && arg1 <= 0xcddf) ||
               (arg1 >= 0xcde6 && arg1 <= 0xcde8)) {
        var2 = (const char*)FindStringInList_02072a68(var0, 0x6c);
    } else {
        var1 = 1;
        if (arg2 == 2) {
            var2 = (const char*)FindStringInList_02072a68(var0, 0x70);
        } else if (arg1 >= 0x7918 && arg1 < 0x7d00) {
            var2 = (const char*)FindStringInList_02072a68(var0, 0x6f);
        } else {
            var2 = (const char*)FindStringInList_02072a68(var0, 0x6e);
        }
    }

    if (arg4 != 0) {
        if (var1 == 0) return;
    }
    if (var2 == 0) return;

    void* var3 = (void*)GetMessageWindow_020421a0();
    ClearMessageParams_02046380(var3);
    SetMessageNumber_020465c0((struct MessageWindow_020465c0*)var3, 0, arg1);
    memcpy(arg3, (void*)var2, strlen(var2));
}

extern "C" int GetWirelessSignalStrength_020d4ac8(void);
extern "C" void func_ov023_021f6600(void* arg0, int arg1, int arg2);
extern "C" void func_ov023_021f65d4(void* arg0, int arg1, int arg2);

// USA: func_ov004_0215781c
extern "C" ARM void func_ov004_0215781c(void* arg0) {
    int var0 = GetWirelessSignalStrength_020d4ac8();
    for (int var1 = 0; var1 < 4; var1++) {
        if (var1 == var0) {
            func_ov023_021f6600(arg0, var1 + 0x29, 8);
        } else {
            func_ov023_021f65d4(arg0, var1 + 0x29, 8);
        }
    }
}

// USA: func_ov004_02157874
extern "C" ARM void func_ov004_02157874(void* arg0) {
    for (int var0 = 0; var0 < 4; var0++) {
        func_ov023_021f65d4(arg0, var0 + 0x29, 8);
    }
}

extern "C" void* FindMenuSprite_ov004_02156fa0(void*, int);

class Struct_ov004_021578a8 {
public:
    virtual void inline_ov004_021578a8(); virtual void inline_ov004_021578a8_2(); virtual void inline_ov004_021578a8_3(); virtual void inline_ov004_021578a8_4();
    virtual void inline_ov004_021578a8_5(); virtual void inline_ov004_021578a8_6(); virtual void inline_ov004_021578a8_7();
    virtual void inline_ov004_021578a8_8(Vector3i* arg0);
    virtual Vector3i inline_ov004_021578a8_9();
};

// USA: MoveDQVCPriceDigitArrows_ov004_021578a8
extern "C" ARM void MoveDQVCPriceDigitArrows_ov004_021578a8(void* menu) {
    Vector3i position;

    Struct_ov004_021578a8* upArrow = (Struct_ov004_021578a8*)FindMenuSprite_ov004_02156fa0(menu, 0x517);
    if (upArrow) {
        position = upArrow->inline_ov004_021578a8_9();
        int upArrowX = (0xd1 - (data_ov004_021707e0[0x3e] << 3)) << 0xc;
        position.x = upArrowX;
        position.y = 0x26000;
        upArrow->inline_ov004_021578a8_8(&position);
    }

    Struct_ov004_021578a8* downArrow = (Struct_ov004_021578a8*)FindMenuSprite_ov004_02156fa0(menu, 0x518);
    if (downArrow) {
        position = downArrow->inline_ov004_021578a8_9();
        int downArrowX = (0xd1 - (data_ov004_021707e0[0x3e] << 3)) << 0xc;
        position.x = downArrowX;
        position.y = 0x34000;
        downArrow->inline_ov004_021578a8_8(&position);
    }
}

struct ItemBag_0207cf30_3 { short* pItemIds_0_; signed char* pCounts_4_; short slotCount_8_; };
extern "C" signed char GetBagItemCount_020a0b3c(struct ItemBag_0207cf30_3* bag, int itemId);
extern "C" int func_02086d20(unsigned char* arg0);
extern "C" int GetEquipmentBagItemCount_0207c7a0(void* bag, int itemId, int category);

// USA: GetDQVCItemRemainingCapacity_ov004_0215799c
extern "C" ARM int GetDQVCItemRemainingCapacity_ov004_0215799c(void* party, int itemId, unsigned int category, int memberCount) {
    int remainingCapacity = 0;
    unsigned int isBagItem = (category >= 8 && category <= 9);
    if (isBagItem) {
        void* bag = party;
        if (category == 9) {
            bag = (char*)party + 0x204 + 0xc00;
        }
        signed char bagCount = GetBagItemCount_020a0b3c((struct ItemBag_0207cf30_3*)bag, itemId);
        int heldItemCount = func_02086d20((unsigned char*)party);
        remainingCapacity = (memberCount * 8 + 0x63) - (bagCount + heldItemCount);
    } else {
        unsigned int isEquipment = (category <= 7);
        if (isEquipment) {
            remainingCapacity = 0x63 - GetEquipmentBagItemCount_0207c7a0((char*)party + 0x1d4, itemId, 9);
        }
    }
    return remainingCapacity;
}

struct ItemTable_0201099c_10;
struct Struct_02052df8;
struct EquipmentBag_0207c484;
struct QueueNode_02015438;
struct Queue_0203d028_4;

struct Struct_ov004_02157a28 {
    unsigned int category_0_0_ : 4;
    unsigned int unknown_0_4_ : 14;
    unsigned int isCursed_2_2_ : 1;
    unsigned int unknown_2_3_ : 13;
};
struct Struct_ov004_02157a28_2 {
    char unknown_0_[8];
    Struct_ov004_02157a28 unknown_8_;
};
struct Struct_ov004_02157a28_3 {
    char unknown_0_[0xe];
    short purchaseItemId_e_;
    char unknown_10_;
    unsigned char purchaseCount_11_;
    char unknown_12_[0x28];
    short memberCount_3a_;
    char unknown_3c_[0xb];
    unsigned char equippedCount_47_;
    char unknown1_48_[0x55];
    unsigned char isDeliveryPending_9d_;
};

struct Struct_ov004_0216fb90 { int slots_0_[8]; };
extern Struct_ov004_0216fb90 data_ov004_0216fb90;

struct Struct_ov004_02157a28_4 {
    SafeAllocator unknown_0_;
    char itemTable_14_[0x18];
    ItemTable_0201099c_10* pItemTable_2c_;
    int unknown_30_;
    int unknown_34_;
};

extern "C" signed char GetSelectedDQVCMemberIndex_ov004_02157128(void*);
extern "C" void* func_0202ae18(void);
extern "C" int FindMenuItemTable_ov004_02156fd4(void*, int);
extern "C" void RecordObtainedItem_0207cc18(void*, Struct_ov004_02157a28_2*);
extern "C" void SetEquippedItem_02052d7c(struct Struct_02052d7c*, int, short);
extern "C" int AddEquipmentToBag_0207c378(struct EquipmentBag_020732cc*, int, int, int);
extern "C" void SendPartyMemberEquippedItems_ov017_021c3fb4(int, int);
extern "C" void SendPartyMemberBodyAppearance_ov017_021c4418(int, int);
extern "C" void QueuePartyMemberStatusPacket_ov017_021c9e00(int, int, int, int);
extern "C" void QueuePartyMemberModelLoad_ov017_0218f5a4(GameResources*, int, int, int, int);
extern "C" void QueueMenuScriptEntry_ov011_021848a0(void*, int);

extern "C" int GetItemDataId_020de56c(void* itemData);
extern "C" struct ItemData_0201099c_9* FindItemData_020dedd0(struct ItemTable_0201099c_10*, int);
extern "C" void* InitItemTable_020de824(void*);
extern "C" void ResetItemContext_0207cbe8(char*);
extern "C" void DestroyItemContext_0207cc0c(char*);
extern "C" void* GetParty_02010828(struct GameState*);
extern "C" int GetEquippedItem_02052df8(Struct_02052df8*, int);
extern "C" int RemoveEquipmentFromBag_0207c484(struct EquipmentBag_0207c484*, int, int, int);
extern "C" void SetStatusFlags_020483f0(unsigned char*, unsigned short);
extern "C" int IsLocalWirelessOn_0202b7d8(int*);
extern "C" int GetQueueHeadType_02046b24(QueueNode_02015438**);
extern "C" void UpdateTaskQueue_ov017_021a3498(Queue_0203d028_4*);

// USA: EquipPurchasedDQVCItem_ov004_02157a28
extern "C" ARM int EquipPurchasedDQVCItem_ov004_02157a28(void* menu, int isForced) {
    short memberIndex = ((short)GetSelectedDQVCMemberIndex_ov004_02157128(menu));
    int* localWireless = ((int*)func_0202ae18());
    GameState* gameState = GameState::GetInstance();
    GameObject* member = GetPartyMemberBaseByIndex_0200ff1c(gameState, memberIndex);
    if (!member) return 0;
    ItemTable_0201099c_10* itemTable = (ItemTable_0201099c_10*)((void*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    if (!itemTable) return 0;
    Struct_ov004_02157a28_2* item = ((Struct_ov004_02157a28_2*)FindItemData_020dedd0(itemTable, ((Struct_ov004_02157a28_3*)data_ov004_021707e0)->purchaseItemId_e_));
    if (!item) return 0;
    int category = item->unknown_8_.category_0_0_;
    Struct_ov004_02157a28_4 itemContext;
    InitItemTable_020de824(itemContext.itemTable_14_);
    ResetItemContext_0207cbe8((char*)&itemContext);
    ResetItemContext_0207cbe8((char*)&itemContext);
    itemContext.pItemTable_2c_ = itemTable;
    RecordObtainedItem_0207cc18(&itemContext, item);
    DestroyItemContext_0207cc0c((char*)&itemContext);

    int isEquipment = 0;
    int i;
    for (i = 0; i != 8; i++) {
        if (i == category) {
            isEquipment = 1;
            break;
        }
    }
    if (!isEquipment) return 0;
    Struct_ov004_0216fb90 equipmentSlots = data_ov004_0216fb90;
    int slot = equipmentSlots.slots_0_[i];
    if (slot < 0) return 0;

    char* party = (char*)GetParty_02010828(gameState);
    int equippedItemId = GetEquippedItem_02052df8((Struct_02052df8*)member, slot);
    int isAlreadyEquipped = ((Struct_ov004_02157a28_3*)data_ov004_021707e0)->purchaseItemId_e_ == equippedItemId;
    SetEquippedItem_02052d7c((Struct_02052d7c*)member, slot, ((Struct_ov004_02157a28_3*)data_ov004_021707e0)->purchaseItemId_e_);
    if (((Struct_ov004_02157a28_3*)data_ov004_021707e0)->equippedCount_47_ == 0) {
        AddEquipmentToBag_0207c378((EquipmentBag_020732cc*)(party + 0x1d4), ((Struct_ov004_02157a28_3*)data_ov004_021707e0)->purchaseItemId_e_, (signed char)(((Struct_ov004_02157a28_3*)data_ov004_021707e0)->purchaseCount_11_ - 1), category);
        ((Struct_ov004_02157a28_3*)data_ov004_021707e0)->isDeliveryPending_9d_ = 0;
    } else {
        RemoveEquipmentFromBag_0207c484((EquipmentBag_0207c484*)(party + 0x1d4), ((Struct_ov004_02157a28_3*)data_ov004_021707e0)->purchaseItemId_e_, 1, category);
    }
    ((Struct_ov004_02157a28_3*)data_ov004_021707e0)->equippedCount_47_++;
    if (((Struct_ov004_02157a28_2*)FindItemData_020dedd0(itemTable, equippedItemId))) {
        AddEquipmentToBag_0207c378((EquipmentBag_020732cc*)(party + 0x1d4), equippedItemId, 1, category);
    }
    int isAnotherEquipOffered = 0;
    Struct_ov004_02157a28_3* screen = ((Struct_ov004_02157a28_3*)data_ov004_021707e0);
    unsigned char memberCount = screen->memberCount_3a_;
    if (screen->equippedCount_47_ < screen->purchaseCount_11_) {
        if (memberCount >= 2) isAnotherEquipOffered = 1;
    }
    if (!isAlreadyEquipped || isForced) {
        int isCursed = 0;
        Struct_ov004_02157a28_2* purchasedItem = ((Struct_ov004_02157a28_2*)FindItemData_020dedd0(itemTable, ((Struct_ov004_02157a28_3*)data_ov004_021707e0)->purchaseItemId_e_));
        if (purchasedItem && purchasedItem->unknown_8_.isCursed_2_2_) {
            SetStatusFlags_020483f0((unsigned char*)member, 4);
            isCursed = 1;
        }
        if (IsLocalWirelessOn_0202b7d8(localWireless)) {
            SendPartyMemberEquippedItems_ov017_021c3fb4(memberIndex, 1);
            SendPartyMemberBodyAppearance_ov017_021c4418(memberIndex, -1);
            if (isCursed) QueuePartyMemberStatusPacket_ov017_021c9e00(memberIndex, 0, 0, 1);
        }
        GameResources* gameResources = GetGameResources();
        QueueNode_02015438** modelLoadQueue = (QueueNode_02015438**)gameResources->unknown_ptr_array_36fc[1];
        Queue_0203d028_4* queue = (Queue_0203d028_4*)gameResources->unknown_ptr_array_36fc[2];
        BackgroundLoader* backgroundLoader = BackgroundLoader::GetInstance();
        QueuePartyMemberModelLoad_ov017_0218f5a4(gameResources, memberIndex, 1, 0, 0);
        while (GetQueueHeadType_02046b24(modelLoadQueue) == 0x13) {
            backgroundLoader->RemoveAllLocks();
            UpdateTaskQueue_ov017_021a3498((Queue_0203d028_4*)modelLoadQueue);
            if (GetQueueHeadType_02046b24((QueueNode_02015438**)queue) == 0x14) {
                UpdateTaskQueue_ov017_021a3498(queue);
            }
        }
        if (isCursed) {
            if (isAnotherEquipOffered) QueueMenuScriptEntry_ov011_021848a0(menu, 0x3e9);
            else QueueMenuScriptEntry_ov011_021848a0(menu, 0x3e8);
            return 0;
        }
    }
    if (isAnotherEquipOffered) QueueMenuScriptEntry_ov011_021848a0(menu, 0x23bf);
    else QueueMenuScriptEntry_ov011_021848a0(menu, 0x393);
    return 0;
}

struct ZoneFeatures_0201e830;
struct SaveProgress_020a9ea4;

struct Struct_ov004_02157db8 {
    char unknown_0_[0x56b];
    unsigned char npcCompanionKind_56b_0_ : 4;
    unsigned char unknown_56b_4_ : 4;
};

enum { Enum_ov004_021570f0_336 = 0x150 };

struct Struct_ov004_02157db8_2 {
    char unknown_0_[Enum_ov004_021570f0_336];
    struct Struct_ov004_02157db8* pPartyMemberData_150_;
};

struct Struct_ov004_02157db8_3 {
    unsigned int year_0_0_ : 12;
    unsigned int month_1_4_ : 4;
    unsigned int day_2_0_ : 5;
    unsigned int hour_2_5_ : 5;
    unsigned int minute_3_2_ : 6;
};

struct Struct_ov004_02157db8_4 {
    unsigned int savedFlags00_0_;
    unsigned int savedFlags04_4_;
    unsigned int savedFlags08_8_;
    unsigned short savedClearColor_c_;
    short purchaseItemId_e_;
    unsigned char unknown_10_;
    unsigned char purchaseCount_11_;
    signed char buyerMemberIndex_12_;
    unsigned char connectionStep_13_;
    unsigned char isUpdateSuccessful_14_;
    unsigned char isSaleSuccessful_15_;
    unsigned char unknown_16_[2];
    Struct_ov004_02157db8_3 openDateTime_18_;
    unsigned char columnHeights_1c_[0xc];
    unsigned int placedObjectCount_28_;
    unsigned char fontLoadStep_2c_;
    unsigned char savedMusicVolumeLevel_2d_;
    unsigned char unknown_2e_;
    unsigned char unknown_2f_;
    unsigned char isFontReloadNeeded_30_;
    unsigned char unknown_31_;
    signed short memberSelection_32_[6];
    unsigned char priceDigitIndex_3e_;
    unsigned char priceDigits_3f_[7];
    unsigned char entryCount_46_;
    unsigned char equippedCount_47_;
    unsigned char unknown_48_[0x24];
    short saleItemId_6c_;
    unsigned char saleCount_6e_;
    unsigned char saleHeldCount_6f_;
    signed char saleOwnerMemberIndex_70_;
    unsigned char unknown_71_[3];
    unsigned int saleBagCategory_74_;
    unsigned int saleUnitPrice_78_;
    unsigned char equipmentCategories_7c_[8];
    unsigned char saveProgress_84_[8];
    unsigned char nounTable_8c_[0xc];
    unsigned int itemNameBuffer_98_;
    unsigned char isPanelMemberCleared_9c_;
    unsigned char isDeliveryPending_9d_;
    unsigned char unknown_9e_[2];
    unsigned char memberNoun_a0_[0xc];
    unsigned char vocationNoun_ac_[0xc];
};

enum { Enum_ov004_02157db8_620 = 0x26c, Enum_ov004_02157db8_9088 = 0x2380, Enum_ov004_02157db8_16384 = 0x4000, Enum_ov004_02157db8_108 = 0x6c };

extern char gMusicManager_02109bf4[];

extern "C" void* func_ov011_021845f8(unsigned char*, unsigned int);
extern "C" void ResetSaveProgress_020a9ea4(struct SaveProgress_020a9ea4*);
extern "C" void InitNounTable_020e526c(void*);
extern "C" void InitNoun_020e46c4(void*);
extern "C" void* GetZone3D_02012fe4(void);
extern "C" unsigned short GetZoneClearColor_0201e830(struct ZoneFeatures_0201e830* zoneFeatures);
extern "C" void Set3DClearColorAndDepth_020c5588(int, int, int, int, int);
extern "C" void func_020c54a4(int, unsigned int, unsigned int, unsigned short);
extern "C" void func_ov023_021f5598(void*);
extern "C" void GetCurrentDate_020cf0fc(int);
extern "C" void GetCurrentTime_020cf1a8(int);
struct Struct_02018300_3;
extern "C" void DisablePlayerControl_020397cc(Struct_02018300_3*, int);
extern "C" unsigned char GetMusicVolumeLevel_0209ca98(char*);
extern "C" void* func_020d6c00();
extern "C" void SetGlobalFlags_020466e4(unsigned int*, unsigned int);
extern "C" unsigned char GetOwnPartyOrder_02011494(char*, void*);

// USA: OpenDQVCScreen_ov004_02157db8
extern "C" ARM int OpenDQVCScreen_ov004_02157db8(void* menu) {
    GameState* gameState = GameState::GetInstance();
    unsigned char* var1 = (unsigned char*)gameState + Enum_ov004_02157db8_620;
    unsigned char* var2 = (unsigned char*)gameState + Enum_ov004_02157db8_9088;
    unsigned char* dqvcBlock = var1 + 0x5c00;
    unsigned char* var4 = var2 + Enum_ov004_02157db8_16384;

    data_ov004_021707e0 = 0;
    void* heap = func_ov011_021845f8((unsigned char*)menu, 0);
    if (!heap) return 0;
    SafeAllocator* allocator = (SafeAllocator*)((char*)heap + 4);
    Struct_ov004_02157db8_4* screen = (Struct_ov004_02157db8_4*)allocator->Allocate(sizeof(Struct_ov004_02157db8_4));
    data_ov004_021707e0 = (unsigned char*)screen;
    if (!screen) return 0;

    screen->savedFlags00_0_ = 0;
    screen->savedFlags04_4_ = 0;
    screen->savedFlags08_8_ = 0;
    screen->savedClearColor_c_ = 0x3def;
    int var8 = -1;
    screen->purchaseItemId_e_ = var8;
    screen->unknown_10_ = 0;
    screen->purchaseCount_11_ = 1;
    screen->buyerMemberIndex_12_ = var8;
    screen->connectionStep_13_ = 0;
    screen->isUpdateSuccessful_14_ = 0;
    screen->isSaleSuccessful_15_ = 0;
    memset(&screen->openDateTime_18_, 0, 4);
    memset(screen->columnHeights_1c_, 0, 0xc);
    screen->placedObjectCount_28_ = 0;
    screen->fontLoadStep_2c_ = 0;
    screen->savedMusicVolumeLevel_2d_ = 5;
    screen->unknown_2e_ = 5;
    screen->entryCount_46_ = 0;
    screen->equippedCount_47_ = 0;
    screen->unknown_2f_ = 0;
    screen->isFontReloadNeeded_30_ = 0;
    screen->unknown_31_ = 0;
    screen->priceDigitIndex_3e_ = 0;
    memset(screen->priceDigits_3f_, 0, 7);
    unsigned char* equipmentCategories = screen->equipmentCategories_7c_;
    equipmentCategories[0] = 0;
    equipmentCategories[1] = 1;
    equipmentCategories[2] = 4;
    equipmentCategories[3] = 2;
    equipmentCategories[4] = 5;
    equipmentCategories[5] = 3;
    equipmentCategories[6] = 6;
    equipmentCategories[7] = 7;
    int var10 = -1;
    screen->saleItemId_6c_ = var10;
    screen->saleCount_6e_ = 0;
    screen->saleHeldCount_6f_ = 0;
    screen->saleOwnerMemberIndex_70_ = var10;
    screen->saleBagCategory_74_ = var10;
    screen->saleUnitPrice_78_ = 0;
    ResetSaveProgress_020a9ea4((struct SaveProgress_020a9ea4*)screen->saveProgress_84_);
    InitNounTable_020e526c(screen->nounTable_8c_);
    screen->itemNameBuffer_98_ = 0;
    screen->isPanelMemberCleared_9c_ = 0;
    screen->isDeliveryPending_9d_ = 0;
    InitNoun_020e46c4(screen->memberNoun_a0_);
    InitNoun_020e46c4(screen->vocationNoun_ac_);

    void* zone3D = GetZone3D_02012fe4();
    if (!zone3D) return 0;
    void* zoneFeatures = (char*)zone3D + Enum_ov004_02157db8_108;
    if (!zoneFeatures) return 0;
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->savedClearColor_c_ = GetZoneClearColor_0201e830((struct ZoneFeatures_0201e830*)zoneFeatures);

    unsigned int* gameResources = (unsigned int*)GetGameResources();
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->savedFlags00_0_ = GetFlags00((GameResources*)gameResources);
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->savedFlags04_4_ = GetFlags04((GameResources*)gameResources);
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->savedFlags08_8_ = GetFlags08((GameResources*)gameResources);
    SetFlags00((GameResources*)gameResources, 4);
    SetFlags04((GameResources*)gameResources, 0x8de);

    int var14 = 0;
    Set3DClearColorAndDepth_020c5588(0, 0x1f, 0x7fff, 0, 0);
    func_020c54a4(0, 0, 0, 0);

    void* itemTable = ((void*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    if (itemTable != 0) {
        func_ov023_021f5598(itemTable);
    }
    int date[4];
    int time[3];
    GetCurrentDate_020cf0fc((int)date);
    GetCurrentTime_020cf1a8((int)time);

    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->openDateTime_18_.year_0_0_ = date[0] + 0x7d0;
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->openDateTime_18_.month_1_4_ = date[1];
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->openDateTime_18_.day_2_0_ = date[2];
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->openDateTime_18_.hour_2_5_ = time[0];
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->openDateTime_18_.minute_3_2_ = time[1];

    DisablePlayerControl_020397cc((Struct_02018300_3*)gameState->GetUnknownGameObject(), 1);
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->savedMusicVolumeLevel_2d_ = GetMusicVolumeLevel_0209ca98(gMusicManager_02109bf4);
    unsigned int var18 = *(unsigned int*)(var4 + 0x50);
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->unknown_2f_ = (var18 & 1) ? 1 : 0;
    SetGlobalFlags_020466e4((unsigned int*)func_020d6c00(), 0xf);

    host_shop(dqvcBlock);
    short* entryItemId = (short*)(dqvcBlock + 4);
    for (int i = 0; i < 6; ) {
        if (*entryItemId > 0) {
            ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->entryCount_46_++;
        }
        i++;
        entryItemId = (short*)((char*)entryItemId + 0x28);
    }

    void* itemNameHeap = func_ov011_021845f8((unsigned char*)menu, 9);
    if (!itemNameHeap) return 0;
    SafeAllocator* itemNameAllocator = (SafeAllocator*)((char*)itemNameHeap + 4);
    void* itemNameBuffer = itemNameAllocator->Allocate(0x10800);
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->itemNameBuffer_98_ = (unsigned int)itemNameBuffer;
    memset((void*)((Struct_ov004_02157db8_4*)data_ov004_021707e0)->itemNameBuffer_98_, 0, 0x10800);

    unsigned char ownPartyOrder[4];
    unsigned char memberCount = GetOwnPartyOrder_02011494((char*)gameState, ownPartyOrder);
    for (int i = 0; i < memberCount; i++) {
        ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[i] = ownPartyOrder[i];
    }
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[4] = memberCount;

    for (int i = 0; i < ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[4]; i++) {
        void* member = (void*)GetPartyMemberBaseByIndex_0200ff1c(gameState, ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[i]);
        if (member != 0) {
            struct Struct_ov004_02157db8* memberData = ((struct Struct_ov004_02157db8_2*)member)->pPartyMemberData_150_;
            int isNPCCompanion;
            if (memberData != 0) {
                isNPCCompanion = memberData->npcCompanionKind_56b_0_ != 0;
            } else {
                isNPCCompanion = 0;
            }
            if (isNPCCompanion != 0) {
                int shiftIndex = i;
                while (shiftIndex < ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[4]) {
                    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[shiftIndex] = ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[shiftIndex + 1];
                    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[shiftIndex + 1] = -1;
                    shiftIndex++;
                }
                ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[4] = ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[4] - 1;
            }
        }
    }
    ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[5] = ((Struct_ov004_02157db8_4*)data_ov004_021707e0)->memberSelection_32_[0];
    return 0;
}

enum { Enum_ov004_02158298_108 = 0x6c, Enum_ov004_02158298_620 = 0x26c, Enum_ov004_02158298_14096 = 0x3710 };

struct Struct_0201e828;
extern "C" void SetZoneClearColor_0201e828(Struct_0201e828*, unsigned short);

extern "C" void EnablePlayerControl_020397c0(void* object);

extern "C" void* func_020d6c00(void);
struct GlobalFlags_02038598_4;
extern "C" void ClearGlobalFlags_020466f4(struct GlobalFlags_02038598_4* globalFlags, unsigned int mask);

struct Struct_ov004_02158298 { unsigned int savedFlags00_0_; unsigned int savedFlags04_4_; unsigned int savedFlags08_8_; unsigned short savedClearColor_c_; };

struct Struct_ov004_02158298_2 { char unknown_0_[0xc]; unsigned short dqvcFlags_c_0_ : 13; unsigned short unknown_d_5_ : 3; };
struct Struct_ov004_02158298_3 { char unknown_0_[0x5d00]; struct Struct_ov004_02158298_2 unknown_5d00_; };

// USA: CloseDQVCScreen_ov004_02158298
extern "C" ARM int CloseDQVCScreen_ov004_02158298(void) {
    GameState* gameState = GameState::GetInstance();
    unsigned int* gameResources = (unsigned int*)((int)GetGameResources());
    ClearFlags00((GameResources*)gameResources, ~0);
    ClearFlags04((GameResources*)gameResources, ~0);
    ClearFlags08((GameResources*)gameResources, ~0);
    SetFlags00((GameResources*)gameResources, ((Struct_ov004_02158298*)data_ov004_021707e0)->savedFlags00_0_);
    SetFlags04((GameResources*)gameResources, ((Struct_ov004_02158298*)data_ov004_021707e0)->savedFlags04_4_);
    SetFlags08((GameResources*)gameResources, ((Struct_ov004_02158298*)data_ov004_021707e0)->savedFlags08_8_);

    void* zoneFeatures = GetZone3D_02012fe4();
    if (!zoneFeatures) return 0;
    zoneFeatures = (char*)zoneFeatures + Enum_ov004_02158298_108;
    if (!zoneFeatures) return 0;
    SetZoneClearColor_0201e828((struct Struct_0201e828*)zoneFeatures, ((Struct_ov004_02158298*)data_ov004_021707e0)->savedClearColor_c_);

    EnablePlayerControl_020397c0(gameState->GetUnknownGameObject());

    struct Struct_ov004_02158298_3* var3 = (struct Struct_ov004_02158298_3*)((char*)gameState + Enum_ov004_02158298_620);
    var3->unknown_5d00_.dqvcFlags_c_0_ &= ~0x20;

    ClearGlobalFlags_020466f4((struct GlobalFlags_02038598_4*)func_020d6c00(), 0xf);

    unsigned char* talkTask = *(unsigned char**)((char*)gameResources + Enum_ov004_02158298_14096);
    if (talkTask[2] != 0) {
        talkTask[0x139] = 1;
    }
    return 0;
}

enum { Enum_ov004_021583a8_14076 = 0x36fc, Enum_ov004_021583a8_15176 = 0x3b48, Enum_ov004_021583a8_17556 = 0x4494 };
enum { Enum_ov004_021583a8_92 = 0x5c, Enum_ov004_021583a8_2400 = 0x960, Enum_ov004_021583a8_2456 = 0x998 };

struct Struct_ov004_021583a8_6;
struct Struct_ov004_021583a8_7 {
    char unknown_0_[0x13];
    unsigned char connectionStep_13_;
    unsigned char isUpdateSuccessful_14_;
    char unknown_15_[0x1c - 0x15];
    char columnHeights_1c_[12];
    int placedObjectCount_28_;
};
struct Struct_ov004_021583a8_8 {
    char unknown_0_[Enum_ov004_021583a8_92];
    char* pTextBuffer_5c_;
    char unknown_60_[Enum_ov004_021583a8_2456 - Enum_ov004_021583a8_92 - 4];
    int isOpen_998_;
    char unknown_99c_[4];
    int messageState_9a0_;
};

extern "C" void UpdateWirelessTask_ov017_021b1e24(void*, int);
extern "C" void func_ov004_02157374(void*, int, int, char*, unsigned char);
extern "C" void func_ov004_021571f4(void*, int);
extern "C" void StartMessage_0204500c(void*, const char*, int, int);
extern "C" char* strstr(const char*, const char*);
extern "C" unsigned int strlen(const char*);
extern "C" void* memcpy(void*, const void*, unsigned int);
extern "C" void* memset(void*, int, unsigned int);
struct StringList_02072a68_2;
extern "C" void func_ov004_0215781c(void*);
struct Struct_ov004_021583a8_2;
extern "C" int func_ov017_021b1ffc(Struct_ov004_021583a8_2*);
struct Struct_ov004_021583a8_3;
extern "C" unsigned char func_ov017_021b2010(struct Struct_ov004_021583a8_3*);
extern "C" int func_ov017_021b1fd4(void*);
struct Struct_ov004_021583a8_4;
extern "C" unsigned char func_ov017_021b2024(struct Struct_ov004_021583a8_4*);
struct Struct_ov004_021583a8_5;
extern "C" unsigned char func_ov017_021b2038(struct Struct_ov004_021583a8_5*);
extern "C" void func_ov004_02157874(void*);
struct Struct_ov004_021583a8;
extern "C" unsigned char func_ov017_021b1fe8(struct Struct_ov004_021583a8*);
extern "C" void GetBattleRecords_020ac4c0(void*);
struct Struct_020a059c;
extern "C" void func_020a059c(Struct_020a059c*, unsigned int);
extern "C" void SetBattleRecords_020ac494(void*);
extern "C" void func_ov011_02184be0(void*, int, int);

// USA: UpdateDQVCConnection_ov004_021583a8
extern "C" ARM int UpdateDQVCConnection_ov004_021583a8(void* menu) {
    static unsigned char sShown3;
    static unsigned char sShown2;
    static unsigned char sShown4;
    static unsigned char sShown0;
    static unsigned char sShown1;
    GameState* gameState = GameState::GetInstance();
    Struct_ov004_021583a8_6* gameResources = (Struct_ov004_021583a8_6*)GetGameResources();
    StringList_02072a68_2* stringList;
    Struct_ov004_021583a8_8* messageWindow;
    int errorCode;
    char* errorText;
    int taskQueue;
    void* wirelessTask;
    taskQueue = *(int*)((char*)gameResources + Enum_ov004_021583a8_14076);
    wirelessTask = *(void**)((char*)gameResources + Enum_ov004_021583a8_15176);
    stringList = ((StringList_02072a68_2*)FindMenuStringList_ov004_02157018(menu, 4));
    messageWindow = (Struct_ov004_021583a8_8*)((void*)GetMessageWindow_020421a0());
    int connectionStep = ((Struct_ov004_021583a8_7*)data_ov004_021707e0)->connectionStep_13_;
    if (connectionStep == 2) {
        func_ov004_0215781c(menu);
        errorCode = func_ov017_021b1ffc((Struct_ov004_021583a8_2*)wirelessTask);
        int errorKind = ((int)func_ov017_021b2010((Struct_ov004_021583a8_3*)wirelessTask));
        if (errorCode > 0 && sShown4 == 0) {
            if (sShown3 == 0) {
                errorText = messageWindow->pTextBuffer_5c_;
                memset(errorText, 0, Enum_ov004_021583a8_2400);
                func_ov004_02157374(menu, errorCode, errorKind, errorText, (int)1);
                if (errorText[0] != 0) {
                    if (errorText == strstr(errorText, "<PAGE>")) {
                        errorText += 6;
                    }
                    StartMessage_0204500c(messageWindow, errorText, 0, 0xe3);
                    messageWindow->isOpen_998_ = 1;
                    sShown3 = 1;
                }
            } else {
                if (messageWindow->messageState_9a0_ != 0) {
                    return 1;
                }
                sShown4 = 1;
            }
        }
        UpdateWirelessTask_ov017_021b1e24(wirelessTask, taskQueue);
        int connectionProgress = func_ov017_021b1fd4(wirelessTask) >> 12;
        if (sShown4 == 0) {
            func_ov004_021571f4(menu, connectionProgress);
        }
        int sessionState = ((int)func_ov017_021b2024((Struct_ov004_021583a8_4*)wirelessTask));
        int sessionStep = ((int)func_ov017_021b2038((Struct_ov004_021583a8_5*)wirelessTask));
        if (sShown2 == 0 && sessionState == 4 && sessionStep == 0) {
            StartMessage_0204500c(messageWindow, ((char*)FindStringInList_02072a68(stringList, 0x2e)), 0, 0xe3);
            messageWindow->isOpen_998_ = 1;
            sShown2 = 1;
        }
        if (sShown0 == 0) {
            if ((sessionState == 4 && sessionStep == 5) || (sShown4 != 0 && errorCode > 0)) {
                if (sShown4 == 0) {
                    StartMessage_0204500c(messageWindow, ((char*)FindStringInList_02072a68(stringList, 0x25)), 0, 0xe3);
                } else {
                    StartMessage_0204500c(messageWindow, ((char*)FindStringInList_02072a68(stringList, 0x33)), 0, 0xe3);
                }
                messageWindow->isOpen_998_ = 1;
                sShown0 = 1;
            }
        }
        if (*(int*)((char*)gameResources + Enum_ov004_021583a8_17556) == 0) {
            ((Struct_ov004_021583a8_7*)data_ov004_021707e0)->connectionStep_13_++;
            gameState = GameState::GetInstance();
            DisablePlayerControl_020397cc((Struct_02018300_3*)gameState->GetUnknownGameObject(), 1);
        }
    } else if (connectionStep == 3) {
        if (messageWindow->messageState_9a0_ != 3) {
            return 1;
        }
        func_ov004_02157874(menu);
        char* messageText = messageWindow->pTextBuffer_5c_;
        memset(messageText, 0, Enum_ov004_021583a8_2400);
        char* reasonText = 0;
        int resultFlags = ((int)func_ov017_021b1fe8((Struct_ov004_021583a8*)wirelessTask));
        if (resultFlags & 1) {
            unsigned char records[0xb0];
            GetBattleRecords_020ac4c0(records);
            func_020a059c((Struct_020a059c*)records, 1);
            SetBattleRecords_020ac494(records);
            char* successText = ((char*)FindStringInList_02072a68(stringList, 0x26));
            memcpy(messageText, successText, strlen(successText));
            ((Struct_ov004_021583a8_7*)data_ov004_021707e0)->isUpdateSuccessful_14_ = 1;
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x3af);
        } else {
            if (resultFlags & 0x80) {
                reasonText = ((char*)FindStringInList_02072a68(stringList, 0x35));
            } else if (sShown2 != 0) {
                reasonText = ((char*)FindStringInList_02072a68(stringList, 0x2f));
            }
            if (reasonText != 0) {
                int reasonLength = strlen(reasonText);
                memcpy(messageText, reasonText, reasonLength);
                messageText += reasonLength;
            }
            if (sShown4 == 0) {
                int reportedErrorCode = func_ov017_021b1ffc((Struct_ov004_021583a8_2*)wirelessTask);
                int reportedErrorKind = ((int)func_ov017_021b2010((Struct_ov004_021583a8_3*)wirelessTask));
                func_ov004_02157374(menu, reportedErrorCode, reportedErrorKind, messageText, (int)0);
                messageText += strlen(messageText);
            }
            char* questionText = ((char*)FindStringInList_02072a68(stringList, 0x27));
            memcpy(messageText, questionText, strlen(questionText));
            func_ov011_02184be0(menu, 0x47, 0x46);
            ((Struct_ov004_021583a8_7*)data_ov004_021707e0)->isUpdateSuccessful_14_ = 0;
        }
        char* shownText = messageWindow->pTextBuffer_5c_;
        if (shownText == strstr(shownText, "<PAGE>")) {
            shownText += 6;
        }
        StartMessage_0204500c(messageWindow, shownText, 0, 0xe3);
        messageWindow->isOpen_998_ = 1;
        *((unsigned char*)wirelessTask + 1) = 1;
        ((Struct_ov004_021583a8_7*)data_ov004_021707e0)->connectionStep_13_ = 0;
        Struct_ov004_021583a8_7* screen = ((Struct_ov004_021583a8_7*)data_ov004_021707e0);
        memset(screen->columnHeights_1c_, 0, 12);
        screen->placedObjectCount_28_ = 0;
        return 0;
    }
    return 1;
}

enum { Enum_ov004_0215883c_1788 = 0x6fc, Enum_ov004_0215883c_2888 = 0xb48, Enum_ov004_0215883c_1172 = 0x494 };

extern "C" int ResetWirelessTask_ov017_021b1d44(unsigned char*, int, int);
struct Struct_ov004_0215883c_4;
extern "C" unsigned char func_ov017_021b2060(Struct_ov004_0215883c_4* arg0);
struct Struct_ov004_0215883c_3;
extern "C" unsigned char IsUserInfoErased_ov017_021b204c(Struct_ov004_0215883c_3* wirelessTask);
struct MusicManager_02109bf4_4;
extern "C" void StopMusic_0209c678(struct MusicManager_02109bf4_4* manager, int fadeDuration);
struct Struct_ov004_0215883c_2 { char unknown_0_[0xb4]; int downloadBufferSize_b4_; };
extern "C" int GetMenuDownloadBufferSize_ov011_02184548(struct Struct_ov004_0215883c_2* menu);
struct Struct_ov004_0215883c { char unknown_0_[0xb0]; int pDownloadBuffer_b0_; };
extern "C" int GetMenuDownloadBuffer_ov011_02184540(struct Struct_ov004_0215883c* menu);

// USA: func_ov004_0215883c
extern "C" ARM int func_ov004_0215883c(void* arg0) {
    void* var0 = GetGameResources();
    void* var1 = *(void**)((char*)var0 + 0x3000 + Enum_ov004_0215883c_1788);
    unsigned char var2 = data_ov004_021707e0[0x13];
    void* var3 = *(void**)((char*)var0 + 0x3000 + Enum_ov004_0215883c_2888);

    if (var2 != 0) goto notZero;
    {
        void* var4 = func_ov011_021845f8((unsigned char*)arg0, (int)1);
        if (!var4) {
            QueueMenuScriptEntry_ov011_021848a0(arg0, 0x395);
            data_ov004_021707e0[0x13] = 0;
            return 0;
        }
        if (!((void*)ResetWirelessTask_ov017_021b1d44((unsigned char*)var3, 1, 1))) {
            QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3ac);
            data_ov004_021707e0[0x13] = 0;
            return 0;
        }
        int var5 = 0x12;
        data_ov004_021707e4 = var5;
        StopMusic_0209c678((MusicManager_02109bf4_4*)gMusicManager_02109bf4, var5);
        *(void**)((char*)var3 + 8) = (char*)var4 + 4;
        int var6 = GetMenuDownloadBufferSize_ov011_02184548((struct Struct_ov004_0215883c_2*)arg0);
        int var7 = GetMenuDownloadBuffer_ov011_02184540((struct Struct_ov004_0215883c*)arg0);
        *(int*)((char*)var3 + 0x34) = var7;
        *(int*)((char*)var3 + 0x38) = var6;
        data_ov004_021707e0[0x13]++;
        goto retTrue;
    }
notZero:
    if (var2 == 1) {
        int var8 = data_ov004_021707e4 - 1;
        data_ov004_021707e4 = var8;
        if (var8 > 0) return 1;

        UpdateWirelessTask_ov017_021b1e24(var3, (int)var1);
        if (!func_ov017_021b2060((Struct_ov004_0215883c_4*)var3)) goto retTrue;
        if (IsUserInfoErased_ov017_021b204c((Struct_ov004_0215883c_3*)var3)) {
            if (*(int*)((char*)var0 + 0x4000 + Enum_ov004_0215883c_1172) == 0) {
                QueueMenuScriptEntry_ov011_021848a0(arg0, 0x233d);
                return 0;
            }
        }
        if (IsUserInfoErased_ov017_021b204c((Struct_ov004_0215883c_3*)var3)) goto retTrue;
        data_ov004_021707e0[0x13]++;
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x385);
        return 0;
    }
retTrue:
    return 1;
}

struct Struct_ov004_021589e8 {
    unsigned int year_0_0_ : 12;
    unsigned int month_1_4_ : 4;
    unsigned int day_2_0_ : 5;
    unsigned int hour_2_5_ : 5;
    unsigned int minute_3_2_ : 6;
};

extern "C" int func_ov017_021b213c(Struct_ov004_021589e8 arg0, Struct_ov004_021589e8 arg1);
extern "C" void ResetMessageWindow_02043204(char* window);
extern "C" void func_ov023_021f65d4(void* arg0, int arg1, int arg2);

// USA: func_ov004_021589e8
extern "C" ARM int func_ov004_021589e8(void* arg0) {
    char* var0 = (char*)GameState::GetInstance() + R(0xc, 0x26c) + 0x5c00;
    Struct_ov004_021589e8 var1 = *(Struct_ov004_021589e8*)(var0 + 0xf4);
    Struct_ov004_021589e8 var2 = *(Struct_ov004_021589e8*)(data_ov004_021707e0 + 0x18);
    if (func_ov017_021b213c(var1, var2) != 0) {
        char* var3 = (char*)GetMessageWindow_020421a0();
        ResetMessageWindow_02043204(var3);
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x387);
    } else {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3a2);
    }
    func_ov023_021f65d4(arg0, 2, 8);
    return 0;
}


extern "C" void ClearMessageParams_02046380(void* window);
struct ItemData_0201099c_9;
extern "C" void* FindNounInTable_020e5294(void*, int);
extern "C" int IsLocalWirelessGuest_0202c540(void* wireless);
extern "C" int IsLocalWirelessOn_0202b7d8(int* wireless);

struct Struct_ov004_02158a60 {
    unsigned char unknown_0_[0xf8];
    short unknown_f8_;
    unsigned short unknown_fa_;
    unsigned char unknown_fc_[0x10];
    unsigned short unknown_10c_0_ : 13;
    unsigned short unknown_10d_5_ : 3;
    unsigned char unknown_10e_[2];
};

struct Struct_ov004_02158a60_2 {
    unsigned char unknown1_0_[0x5e6c];
    Struct_ov004_02158a60 unknown_5e6c_;
};

// USA: func_ov004_02158a60
extern "C" ARM int func_ov004_02158a60(void* arg0) {
    Struct_ov004_02158a60* var0 = &((Struct_ov004_02158a60_2*)GameState::GetInstance())->unknown_5e6c_;
    short var1 = var0->unknown_f8_;
    if (var1 > 0 || var0->unknown_fa_ != 0) {
        void* var2 = (void*)GetMessageWindow_020421a0();
        ClearMessageParams_02046380(var2);
        struct ItemTable_0201099c_10* var3 = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(arg0, 5));
        struct ItemData_0201099c_9* var4 = FindItemData_020dedd0(var3, var0->unknown_f8_);
        int var6 = ((int)FindNounInTable_020e5294(((char*)data_ov004_021707e0) + 0x8c, *(short*)((char*)var4 + 0x18)));
        *(int*)((char*)var2 + 0x18) = var6;
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3a3);
        return 0;
    }

    void* var7 = func_0202ae18();
    if (IsLocalWirelessGuest_0202c540(var7) != 0) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3ae);
        return 0;
    }
    if (IsLocalWirelessOn_0202b7d8((int*)var7) != 0) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x24cd);
        return 0;
    }
    if (var0->unknown_10c_0_ & 0x10) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3a6);
        return 0;
    }
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3b0);
    return 0;
}

struct Struct_ov004_02158b78 { char unknown_0_[0xf6c]; int unknown_f6c_; };
extern "C" void* FindMenuNumber_ov004_02156f38(void*, int);
extern "C" void* FindMenuWindow_ov004_02156f6c(void*, int);
extern "C" void RedrawMenuWindow_ov023_021f809c(void*, void*);

class Struct_ov004_02158b78_2 {
public:
    virtual void inline_ov004_02158b78(); virtual void inline_ov004_02158b78_2(); virtual void inline_ov004_02158b78_3(); virtual void inline_ov004_02158b78_4();
    virtual void inline_ov004_02158b78_5(); virtual void inline_ov004_02158b78_6(); virtual void inline_ov004_02158b78_7(); virtual void inline_ov004_02158b78_8();
    virtual void inline_ov004_02158b78_9(); virtual void inline_ov004_02158b78_10(); virtual void inline_ov004_02158b78_11(); virtual void inline_ov004_02158b78_12();
    virtual void inline_ov004_02158b78_13(); virtual void inline_ov004_02158b78_14(); virtual void inline_ov004_02158b78_15(); virtual void inline_ov004_02158b78_16();
    virtual void inline_ov004_02158b78_17(); virtual void inline_ov004_02158b78_18(); virtual void inline_ov004_02158b78_19(); virtual void inline_ov004_02158b78_20();
    virtual void inline_ov004_02158b78_21(); virtual void inline_ov004_02158b78_22(); virtual void inline_ov004_02158b78_23(); virtual void inline_ov004_02158b78_24();
    virtual void inline_ov004_02158b78_25(); virtual void inline_ov004_02158b78_26(); virtual void inline_ov004_02158b78_27(); virtual void inline_ov004_02158b78_28();
    virtual void inline_ov004_02158b78_29(); virtual void inline_ov004_02158b78_30(); virtual void inline_ov004_02158b78_31(); virtual void inline_ov004_02158b78_32();
    virtual void inline_ov004_02158b78_33(); virtual void inline_ov004_02158b78_34(); virtual void inline_ov004_02158b78_35(); virtual void inline_ov004_02158b78_36();
    virtual void inline_ov004_02158b78_37(); virtual void inline_ov004_02158b78_38(); virtual void inline_ov004_02158b78_39(); virtual void inline_ov004_02158b78_40();
    virtual void inline_ov004_02158b78_41(); virtual void inline_ov004_02158b78_42(); virtual void inline_ov004_02158b78_43(); virtual void inline_ov004_02158b78_44();
    virtual void inline_ov004_02158b78_45(); virtual void inline_ov004_02158b78_46(); virtual void inline_ov004_02158b78_47(); virtual void inline_ov004_02158b78_48();
    virtual void inline_ov004_02158b78_49(); virtual void inline_ov004_02158b78_50(); virtual void inline_ov004_02158b78_51(); virtual void inline_ov004_02158b78_52();
    virtual void inline_ov004_02158b78_53(); virtual void inline_ov004_02158b78_54(); virtual void inline_ov004_02158b78_55(); virtual void inline_ov004_02158b78_56();
    virtual void inline_ov004_02158b78_57(int arg0);
};

// USA: func_ov004_02158b78
extern "C" ARM int func_ov004_02158b78(void* arg0) {
    Struct_ov004_02158b78_2* var0 = (Struct_ov004_02158b78_2*)FindMenuNumber_ov004_02156f38(arg0, 0xc9);
    if (var0) {
        struct Struct_ov004_02158b78* var1 = (struct Struct_ov004_02158b78*)GetParty_02010828(GameState::GetInstance());
        var0->inline_ov004_02158b78_57(var1->unknown_f6c_);
        void* var2 = FindMenuWindow_ov004_02156f6c(arg0, 0x16);
        if (var2) RedrawMenuWindow_ov023_021f809c(var2, arg0);
    }
    return 0;
}

extern "C" int GetMenuGridCursorIndex_ov004_02156e2c(void* menu, int id);
extern "C" void* GetDQVCEntry_ov004_021570a4(void*, int);
extern "C" void* func_ov004_02157054(void*, int);

struct Struct_ov004_02158bd4;
extern "C" void func_ov023_021fbdf4(Struct_ov004_02158bd4*, int);
extern "C" void func_ov023_021fbdcc(void*, int);
struct ItemData_0201099c_9 { unsigned int unknown_0_[8]; };
extern "C" void ClearMenuOutsideTouchAction_ov023_021f6eb8(void* objectList, int index);
extern "C" int ShowDQVCItemHeldCounts_ov004_0215d738(void*);
extern "C" void func_ov023_021f6600(void*, int, int);
extern "C" int ShowDQVCEquipComparison_ov004_0215cec4(void*);
extern "C" int ShowSelectedDQVCItemOwnedCount_ov004_0215d384(void* menu);
extern "C" void SetMenuOutsideTouchAction_ov023_021f6e90(char* objectList, int index, const void* action);

struct Struct_ov004_02158bd4_2 { char unknown_0_[8]; unsigned int category_8_0_ : 4; };

// USA: ShowSelectedDQVCItemInfo_ov004_02158bd4
extern "C" ARM int ShowSelectedDQVCItemInfo_ov004_02158bd4(void* menu) {
    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x5b);
    if (cursorIndex < 0) return 0;
    void* entry = GetDQVCEntry_ov004_021570a4(menu, (unsigned char)cursorIndex);
    if (!entry) return 0;

    void* window = FindMenuWindow_ov004_02156f6c(menu, 0x15);
    if (window) {
        RedrawMenuWindow_ov023_021f809c(window, menu);
    }

    void* itemInfoPanel = func_ov004_02157054(menu, 7);
    if (itemInfoPanel) {
        if (data_ov004_021707e0[0x9c] == 0) {
            func_ov023_021fbdf4((Struct_ov004_02158bd4*)itemInfoPanel, -1);
            data_ov004_021707e0[0x9c] = 1;
        }
        func_ov023_021fbdcc(itemInfoPanel, *(short*)((char*)entry + 0));
    }

    void* itemTable = (void*)FindMenuItemTable_ov004_02156fd4(menu, 5);
    if (!itemTable) return 0;
    ItemData_0201099c_9* item = FindItemData_020dedd0((ItemTable_0201099c_10*)itemTable, *(short*)((char*)entry + 0));
    if (!item) return 0;

    void* objectList = GetMenuObjectList_ov011_021849c8(menu);
    ClearMenuOutsideTouchAction_ov023_021f6eb8(objectList, 0);

    char outsideTouchAction[0x16];
    VectorizedMemset(outsideTouchAction, 0, 0x16);
    *(short*)(outsideTouchAction + 0x14) = -1;
    *(short*)(outsideTouchAction + 0x12) = 0x384;

    int category = ((Struct_ov004_02158bd4_2*)item)->category_8_0_;
    switch (category) {
        case 8:
        case 9:
            ShowDQVCItemHeldCounts_ov004_0215d738(menu);
            func_ov023_021f65d4(menu, 0x17, 8);
            func_ov023_021f65d4(menu, 0x1b, 8);
            func_ov023_021f6600(menu, 0x1c, 8);
            outsideTouchAction[0] = 3;
            *(short*)(outsideTouchAction + 2) = 0x15;
            *(short*)(outsideTouchAction + 4) = 0x1c;
            *(short*)(outsideTouchAction + 6) = 0x16;
            break;
        default:
            ShowDQVCEquipComparison_ov004_0215cec4(menu);
            ShowSelectedDQVCItemOwnedCount_ov004_0215d384(menu);
            func_ov023_021f6600(menu, 0x17, 8);
            func_ov023_021f6600(menu, 0x1b, 8);
            func_ov023_021f65d4(menu, 0x1c, 8);
            outsideTouchAction[0] = 4;
            *(short*)(outsideTouchAction + 2) = 0x15;
            *(short*)(outsideTouchAction + 4) = 0x17;
            *(short*)(outsideTouchAction + 6) = 0x1b;
            *(short*)(outsideTouchAction + 8) = 0x16;
            break;
    }

    SetMenuOutsideTouchAction_ov023_021f6e90((char*)objectList, 0, outsideTouchAction);
    return 0;
}

struct Struct_ov004_02158dcc_2 {
    char unknown_0_[0xe];
    short purchaseItemId_e_;
    char unknown_10_;
    unsigned char purchaseCount_11_;
    signed char buyerMemberIndex_12_;
    char unknown_13_[0x1e];
    unsigned char unknown_31_;
    char unknown_32_[0x8];
    short memberCount_3a_;
    char unknown_3c_[0xb];
    unsigned char equippedCount_47_;
    char unknown_48_[0x44];
    unsigned char itemNames_8c_[1];
};

struct Struct_ov004_02158dcc_3 {
    short itemId_0_;
    short unknown_2_;
    unsigned int remainingStock_4_0_ : 7;
    unsigned int price_4_7_ : 25;
};

struct Struct_ov004_02158dcc_4 {
    char unknown_0_[8];
    unsigned int category_8_0_ : 4;
};

struct Struct_ov004_02158dcc_5 {
    char unknown_0_[0xf6c];
    unsigned int gold_f6c_;
};

struct Struct_ov004_02158dcc_6 {
    char unknown_0_[0x18];
    int pItemNoun_18_;
};

struct Struct_ov004_02158dcc_7 {
    char unknown_0_[0x2c];
    Vector3i cursorOffset_2c_;
};
struct Menu_ov004_02158dcc;
extern "C" void* FindNounInTable_020e5294(void*, int);

extern "C" int GetDQVCItemRemainingCapacity_ov004_0215799c(void*, int, unsigned int, int);
extern "C" void SetActiveMenuGrid_ov011_021849e0(struct Menu_ov004_02158dcc* menu, unsigned short gridId);
extern "C" int func_ov004_0215d6f8(void*);
extern "C" void* FindMenuGrid_ov004_02156ed0(void*, int);
extern "C" void* __clear(void*, int);

// USA: SelectDQVCItem_ov004_02158dcc
extern "C" ARM int SelectDQVCItem_ov004_02158dcc(void* menu) {
    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x5b);
    if (cursorIndex < 0) return 0;
    Struct_ov004_02158dcc_3* entry = ((Struct_ov004_02158dcc_3*)GetDQVCEntry_ov004_021570a4(menu, (unsigned char)cursorIndex));
    if (!entry) return 0;
    Struct_ov004_02158dcc_4* item = ((Struct_ov004_02158dcc_4*)FindItemData_020dedd0(((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(menu, 5)), entry->itemId_0_));
    if (!item) return 0;
    int itemNoun = ((int)FindNounInTable_020e5294(((Struct_ov004_02158dcc_2*)data_ov004_021707e0)->itemNames_8c_, GetItemDataId_020de56c(item)));
    ((Struct_ov004_02158dcc_6*)GetMessageWindow_020421a0())->pItemNoun_18_ = itemNoun;
    if (entry->remainingStock_4_0_ == 0) return 0;

    Struct_ov004_02158dcc_5* party = (Struct_ov004_02158dcc_5*)GetParty_02010828(GameState::GetInstance());
    if (GetDQVCItemRemainingCapacity_ov004_0215799c(party, entry->itemId_0_, item->category_8_0_, ((Struct_ov004_02158dcc_2*)data_ov004_021707e0)->memberCount_3a_) == 0) {
        SetActiveMenuGrid_ov011_021849e0((struct Menu_ov004_02158dcc*)menu, 0);
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x236b);
        return 0;
    }
    if (party->gold_f6c_ < entry->price_4_7_) {
        SetActiveMenuGrid_ov011_021849e0((struct Menu_ov004_02158dcc*)menu, 0);
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x2365);
        return 0;
    }

    QueueMenuScriptEntry_ov011_021848a0(menu, 0x5e);
    ((Struct_ov004_02158dcc_2*)data_ov004_021707e0)->purchaseItemId_e_ = entry->itemId_0_;
    ((Struct_ov004_02158dcc_2*)data_ov004_021707e0)->purchaseCount_11_ = 1;
    ((Struct_ov004_02158dcc_2*)data_ov004_021707e0)->buyerMemberIndex_12_ = -1;
    ((Struct_ov004_02158dcc_2*)data_ov004_021707e0)->equippedCount_47_ = 0;
    if (entry->remainingStock_4_0_ == 1 || (entry->price_4_7_ <= party->gold_f6c_ && party->gold_f6c_ < entry->price_4_7_ * 2)) {
        SetActiveMenuGrid_ov011_021849e0((struct Menu_ov004_02158dcc*)menu, 0);
        func_ov004_0215d6f8(menu);
    }
    func_ov023_021f65d4(menu, 0x35, 0x18);
    func_ov023_021f65d4(menu, 0x34, 0x10);
    if (((Struct_ov004_02158dcc_2*)data_ov004_021707e0)->unknown_31_) {
        Struct_ov004_02158dcc_7* grid = ((Struct_ov004_02158dcc_7*)FindMenuGrid_ov004_02156ed0(menu, 0x5b));
        Vector3i zeroVector;
        __clear(&zeroVector, sizeof(zeroVector));
        Vector3i cursorOffset = zeroVector;
        grid->cursorOffset_2c_ = cursorOffset;
        ((Struct_ov004_02158dcc_2*)data_ov004_021707e0)->unknown_31_ = 0;
    }
    return 0;
}

struct Struct_ov004_02158fec {
    virtual void inline_ov004_02158fec();
    virtual void inline_ov004_02158fec_2();
    virtual void inline_ov004_02158fec_3();
    virtual void inline_ov004_02158fec_4();
    virtual void inline_ov004_02158fec_5();
    virtual void inline_ov004_02158fec_6();
    virtual void inline_ov004_02158fec_7();
    virtual void inline_ov004_02158fec_8();
    virtual void inline_ov004_02158fec_9();
    virtual void inline_ov004_02158fec_10();
    virtual void inline_ov004_02158fec_11();
    virtual void inline_ov004_02158fec_12();
    virtual void inline_ov004_02158fec_13();
    virtual void inline_ov004_02158fec_14();
    virtual void inline_ov004_02158fec_15();
    virtual void inline_ov004_02158fec_16();
    virtual void inline_ov004_02158fec_17();
    virtual void inline_ov004_02158fec_18();
    virtual void inline_ov004_02158fec_19();
    virtual void inline_ov004_02158fec_20();
    virtual void inline_ov004_02158fec_21();
    virtual void inline_ov004_02158fec_22();
    virtual void inline_ov004_02158fec_23();
    virtual void inline_ov004_02158fec_24();
    virtual void inline_ov004_02158fec_25();
    virtual void inline_ov004_02158fec_26();
    virtual void inline_ov004_02158fec_27();
    virtual void inline_ov004_02158fec_28();
    virtual void inline_ov004_02158fec_29();
    virtual void inline_ov004_02158fec_30();
    virtual void inline_ov004_02158fec_31();
    virtual void inline_ov004_02158fec_32();
    virtual void inline_ov004_02158fec_33();
    virtual void inline_ov004_02158fec_34();
    virtual void inline_ov004_02158fec_35();
    virtual void inline_ov004_02158fec_36();
    virtual void inline_ov004_02158fec_37();
    virtual void inline_ov004_02158fec_38();
    virtual void inline_ov004_02158fec_39();
    virtual void inline_ov004_02158fec_40();
    virtual void inline_ov004_02158fec_41();
    virtual void inline_ov004_02158fec_42();
    virtual void inline_ov004_02158fec_43();
    virtual void inline_ov004_02158fec_44();
    virtual void inline_ov004_02158fec_45();
    virtual void inline_ov004_02158fec_46();
    virtual void inline_ov004_02158fec_47();
    virtual void inline_ov004_02158fec_48();
    virtual void inline_ov004_02158fec_49();
    virtual void inline_ov004_02158fec_50();
    virtual void inline_ov004_02158fec_51();
    virtual void inline_ov004_02158fec_52();
    virtual void inline_ov004_02158fec_53();
    virtual void inline_ov004_02158fec_54();
    virtual void inline_ov004_02158fec_55(int);
    virtual void inline_ov004_02158fec_56();
    virtual void inline_ov004_02158fec_57(unsigned int);
    char unknown_4_[8];
    unsigned char flags_c_;
    char unknown_d_[0x20 - 0xd];
    void* pText_20_;
};
struct MenuGrid_ov004_02153e20 {
    char unknown_0_[0x2c];
    Vector3i cursorOffset_2c_;
    char unknown_38_[0x5c - 0x38];
    short page_5c_, pageCount_5e_;
};
struct Struct_ov004_02158fec_2 {
    short itemId_0_;
    short unknown_2_;
    unsigned int remainingStock_4_0_ : 7;
    unsigned int price_4_7_ : 25;
};
struct Struct_ov004_02158fec_3 {
    unsigned int unknown_0_;
    void* pName_4_;
    unsigned int category_8_0_ : 4;
    unsigned int subcategory_8_4_ : 5;
    unsigned int unknown_9_1_ : 23;
};
struct Struct_ov004_02158fec_4 {
    char unknown_0_[0x31];
    unsigned char unknown_31_;
};
struct Struct_ov004_0216fb28 { unsigned char categoryIcons_0_[9]; };
extern const Struct_ov004_0216fb28 data_ov004_0216fb28 __attribute__((aligned(4)));
extern const Vector3i data_ov004_0216fb34;
extern "C" void* FindMenuTextLabel_ov004_02156f04(void*, int);
extern "C" void func_ov023_021fb27c(void*, int);
extern "C" int SetMenuGridCell_ov023_021f9b30(struct MenuGrid_ov004_02153e20*, short, unsigned int, unsigned int);
extern "C" int ShowSelectedDQVCItemInfo_ov004_02158bd4(void*);

// USA: ShowDQVCItemPage_ov004_02158fec
extern "C" ARM int ShowDQVCItemPage_ov004_02158fec(void* menu) {
    int nameLabelId = 0x12c;
    int stockUnitLabelId = nameLabelId + 6;
    int goldLabelId = 0x138;
    int stockNumberId = goldLabelId + 6;
    int priceNumberId = 0x144;
    MenuGrid_ov004_02153e20* grid = ((MenuGrid_ov004_02153e20*)FindMenuGrid_ov004_02156ed0(menu, 0x5b));
    if (grid->pageCount_5e_ <= 1) {
        grid->page_5c_ = 0;
        grid->pageCount_5e_ = 1;
    }
    ItemTable_0201099c_10* itemTable = ((ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    if (!itemTable) return 0;
    Struct_ov004_0216fb28 categoryIcons = data_ov004_0216fb28;
    for (unsigned char i = 0; i < 6; i++) {
        Struct_ov004_02158fec_2* entry = ((Struct_ov004_02158fec_2*)GetDQVCEntry_ov004_021570a4(menu, i));
        if (entry) {
            int color = 15;
            if (entry->remainingStock_4_0_ == 0) color = 3;
            if (entry->itemId_0_ > 0) {
                Struct_ov004_02158fec* nameLabel = ((Struct_ov004_02158fec*)FindMenuTextLabel_ov004_02156f04(menu, nameLabelId));
                if (nameLabel) {
                    Struct_ov004_02158fec_3* item = ((Struct_ov004_02158fec_3*)FindItemData_020dedd0(itemTable, entry->itemId_0_));
                    if (item) {
                        nameLabel->pText_20_ = item->pName_4_;
                        Struct_ov004_02158fec* iconSprite = ((Struct_ov004_02158fec*)FindMenuSprite_ov004_02156fa0(menu, i + 0x14a));
                        if (item->category_8_0_ == 0) {
                            if (iconSprite) func_ov023_021fb27c(iconSprite, (unsigned short)(item->subcategory_8_4_ + 0x26));
                        } else {
                            if (iconSprite) func_ov023_021fb27c(iconSprite, (unsigned short)(categoryIcons.categoryIcons_0_[item->category_8_0_] + 9));
                        }
                    }
                    nameLabel->inline_ov004_02158fec_55(color);
                }
                Struct_ov004_02158fec* stockUnitLabel = ((Struct_ov004_02158fec*)FindMenuTextLabel_ov004_02156f04(menu, stockUnitLabelId));
                if (stockUnitLabel) stockUnitLabel->inline_ov004_02158fec_55(color);
                Struct_ov004_02158fec* goldLabel = ((Struct_ov004_02158fec*)FindMenuTextLabel_ov004_02156f04(menu, goldLabelId));
                if (goldLabel) goldLabel->inline_ov004_02158fec_55(color);
                Struct_ov004_02158fec* stockNumber = ((Struct_ov004_02158fec*)FindMenuNumber_ov004_02156f38(menu, stockNumberId));
                if (stockNumber) {
                    stockNumber->inline_ov004_02158fec_57(entry->remainingStock_4_0_);
                    stockNumber->inline_ov004_02158fec_55(color);
                }
                Struct_ov004_02158fec* priceNumber = ((Struct_ov004_02158fec*)FindMenuNumber_ov004_02156f38(menu, priceNumberId));
                if (priceNumber) {
                    priceNumber->inline_ov004_02158fec_57(entry->price_4_7_);
                    priceNumber->inline_ov004_02158fec_55(color);
                }
            } else {
                Struct_ov004_02158fec* hiddenNameLabel = ((Struct_ov004_02158fec*)FindMenuTextLabel_ov004_02156f04(menu, nameLabelId));
                if (hiddenNameLabel) hiddenNameLabel->flags_c_ |= 8;
                Struct_ov004_02158fec* hiddenStockUnitLabel = ((Struct_ov004_02158fec*)FindMenuTextLabel_ov004_02156f04(menu, stockUnitLabelId));
                if (hiddenStockUnitLabel) hiddenStockUnitLabel->flags_c_ |= 8;
                Struct_ov004_02158fec* hiddenGoldLabel = ((Struct_ov004_02158fec*)FindMenuTextLabel_ov004_02156f04(menu, goldLabelId));
                if (hiddenGoldLabel) hiddenGoldLabel->flags_c_ |= 8;
                Struct_ov004_02158fec* hiddenStockNumber = ((Struct_ov004_02158fec*)FindMenuNumber_ov004_02156f38(menu, stockNumberId));
                if (hiddenStockNumber) hiddenStockNumber->flags_c_ |= 8;
                Struct_ov004_02158fec* hiddenPriceNumber = ((Struct_ov004_02158fec*)FindMenuNumber_ov004_02156f38(menu, priceNumberId));
                if (hiddenPriceNumber) hiddenPriceNumber->flags_c_ |= 8;
                SetMenuGridCell_ov023_021f9b30(grid, 0, i, 0);
                Struct_ov004_02158fec* hiddenIconSprite = ((Struct_ov004_02158fec*)FindMenuSprite_ov004_02156fa0(menu, i + 0x14a));
                if (hiddenIconSprite) hiddenIconSprite->flags_c_ |= 8;
            }
        }
        nameLabelId++;
        stockUnitLabelId++;
        goldLabelId++;
        stockNumberId++;
        priceNumberId++;
    }
    ShowSelectedDQVCItemInfo_ov004_02158bd4(menu);
    if (((Struct_ov004_02158fec_4*)data_ov004_021707e0)->unknown_31_ == 0) {
        Vector3i cursorOffset = data_ov004_0216fb34;
        grid->cursorOffset_2c_ = cursorOffset;
        ((Struct_ov004_02158fec_4*)data_ov004_021707e0)->unknown_31_ = 0;
    }
    return 0;
}

class Struct_ov004_02159384 {
public:
	virtual void inline_ov004_02159384(); virtual void inline_ov004_02159384_2(); virtual void inline_ov004_02159384_3(); virtual void inline_ov004_02159384_4();
	virtual void inline_ov004_02159384_5(); virtual void inline_ov004_02159384_6(); virtual void inline_ov004_02159384_7(); virtual void inline_ov004_02159384_8();
	virtual void inline_ov004_02159384_9(); virtual void inline_ov004_02159384_10(); virtual void inline_ov004_02159384_11(); virtual void inline_ov004_02159384_12();
	virtual void inline_ov004_02159384_13(); virtual void inline_ov004_02159384_14(); virtual void inline_ov004_02159384_15(); virtual void inline_ov004_02159384_16();
	virtual void inline_ov004_02159384_17(); virtual void inline_ov004_02159384_18(); virtual void inline_ov004_02159384_19(); virtual void inline_ov004_02159384_20();
	virtual void inline_ov004_02159384_21(); virtual void inline_ov004_02159384_22(); virtual void inline_ov004_02159384_23(); virtual void inline_ov004_02159384_24();
	virtual void inline_ov004_02159384_25(); virtual void inline_ov004_02159384_26(); virtual void inline_ov004_02159384_27(); virtual void inline_ov004_02159384_28();
	virtual void inline_ov004_02159384_29(); virtual void inline_ov004_02159384_30(); virtual void inline_ov004_02159384_31(); virtual void inline_ov004_02159384_32();
	virtual void inline_ov004_02159384_33(); virtual void inline_ov004_02159384_34(); virtual void inline_ov004_02159384_35(); virtual void inline_ov004_02159384_36();
	virtual void inline_ov004_02159384_37(); virtual void inline_ov004_02159384_38(); virtual void inline_ov004_02159384_39(); virtual void inline_ov004_02159384_40();
	virtual void inline_ov004_02159384_41(); virtual void inline_ov004_02159384_42(); virtual void inline_ov004_02159384_43(); virtual void inline_ov004_02159384_44();
	virtual void inline_ov004_02159384_45(); virtual void inline_ov004_02159384_46(); virtual void inline_ov004_02159384_47(); virtual void inline_ov004_02159384_48();
	virtual void inline_ov004_02159384_49(); virtual void inline_ov004_02159384_50(); virtual void inline_ov004_02159384_51(); virtual void inline_ov004_02159384_52();
	virtual void inline_ov004_02159384_53(); virtual void inline_ov004_02159384_54(); virtual void inline_ov004_02159384_55(); virtual void inline_ov004_02159384_56();
	virtual void inline_ov004_02159384_57(int arg0);
};

// USA: ShowDQVCPurchaseCountAndTotal_ov004_02159384
extern "C" ARM int ShowDQVCPurchaseCountAndTotal_ov004_02159384(void* menu) {
	int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x5b);
	if (cursorIndex < 0) return 0;
	void* entry = GetDQVCEntry_ov004_021570a4(menu, (unsigned char)cursorIndex);
	if (!entry) return 0;

	Struct_ov004_02159384* countNumber = (Struct_ov004_02159384*)FindMenuNumber_ov004_02156f38(menu, 0x25a);
	if (countNumber) {
		countNumber->inline_ov004_02159384_57(data_ov004_021707e0[0x11]);
	}

	Struct_ov004_02159384* totalPriceNumber = (Struct_ov004_02159384*)FindMenuNumber_ov004_02156f38(menu, 0x2bd);
	if (totalPriceNumber) {
		unsigned int stockAndPrice = *(unsigned int*)((char*)entry + 4);
		totalPriceNumber->inline_ov004_02159384_57(data_ov004_021707e0[0x11] * (stockAndPrice >> 7));
	}

	void* countWindow = FindMenuWindow_ov004_02156f6c(menu, 0x19);
	if (countWindow) RedrawMenuWindow_ov023_021f809c(countWindow, menu);

	void* totalPriceWindow = FindMenuWindow_ov004_02156f6c(menu, 0x1a);
	if (totalPriceWindow) RedrawMenuWindow_ov023_021f809c(totalPriceWindow, menu);

	return 0;
}

// USA: func_ov004_02159468
extern "C" ARM int func_ov004_02159468(void) {
    return 0;
}
extern "C" int GetPartyMemberHPColor_020dcc98(signed char);

class Struct_ov004_02159470 {
public:
    virtual void inline_ov004_02159470(); virtual void inline_ov004_02159470_2(); virtual void inline_ov004_02159470_3(); virtual void inline_ov004_02159470_4();
    virtual void inline_ov004_02159470_5(); virtual void inline_ov004_02159470_6(); virtual void inline_ov004_02159470_7(); virtual void inline_ov004_02159470_8();
    virtual void inline_ov004_02159470_9(); virtual void inline_ov004_02159470_10(); virtual void inline_ov004_02159470_11(); virtual void inline_ov004_02159470_12();
    virtual void inline_ov004_02159470_13(); virtual void inline_ov004_02159470_14(); virtual void inline_ov004_02159470_15(); virtual void inline_ov004_02159470_16();
    virtual void inline_ov004_02159470_17(); virtual void inline_ov004_02159470_18(); virtual void inline_ov004_02159470_19(); virtual void inline_ov004_02159470_20();
    virtual void inline_ov004_02159470_21(); virtual void inline_ov004_02159470_22(); virtual void inline_ov004_02159470_23(); virtual void inline_ov004_02159470_24();
    virtual void inline_ov004_02159470_25(); virtual void inline_ov004_02159470_26(); virtual void inline_ov004_02159470_27(); virtual void inline_ov004_02159470_28();
    virtual void inline_ov004_02159470_29(); virtual void inline_ov004_02159470_30(); virtual void inline_ov004_02159470_31(); virtual void inline_ov004_02159470_32();
    virtual void inline_ov004_02159470_33(); virtual void inline_ov004_02159470_34(); virtual void inline_ov004_02159470_35(); virtual void inline_ov004_02159470_36();
    virtual void inline_ov004_02159470_37(); virtual void inline_ov004_02159470_38(); virtual void inline_ov004_02159470_39(); virtual void inline_ov004_02159470_40();
    virtual void inline_ov004_02159470_41(); virtual void inline_ov004_02159470_42(); virtual void inline_ov004_02159470_43(); virtual void inline_ov004_02159470_44();
    virtual void inline_ov004_02159470_45(); virtual void inline_ov004_02159470_46(); virtual void inline_ov004_02159470_47(); virtual void inline_ov004_02159470_48();
    virtual void inline_ov004_02159470_49(); virtual void inline_ov004_02159470_50(); virtual void inline_ov004_02159470_51(); virtual void inline_ov004_02159470_52();
    virtual void inline_ov004_02159470_53(); virtual void inline_ov004_02159470_54();
    virtual void inline_ov004_02159470_55(int arg0);
    int unknown_4_[7];
    void* unknown_20_;
};

// USA: func_ov004_02159470
extern "C" ARM int func_ov004_02159470(void* arg0) {
    GameState* var0 = GameState::GetInstance();
    GetParty_02010828(var0);
    char* var1 = ((char*)data_ov004_021707e0);
    unsigned char var2 = (unsigned char)(*(short*)(var1 + 0x3a));
    int var3 = 0x322;
    for (unsigned char var4 = 0; var4 < var2; var3++, var4++) {
        signed char var5 = func_ov004_021570f0(var4);
        GameObject* var6 = var0->GetPartyMemberByIndex(var5);
        if (!var6) continue;
        Struct_ov004_02159470* var7 = (Struct_ov004_02159470*)FindMenuTextLabel_ov004_02156f04(arg0, var3);
        if (!var7) continue;
        var7->unknown_20_ = var6->baseStats_;
        int var8 = GetPartyMemberHPColor_020dcc98(var5);
        var7->inline_ov004_02159470_55(var8);
    }
    return 0;
}

enum { Enum_ov004_0215951c_336 = 0x150 };

extern unsigned char data_ov004_0216fb10[8];

struct Struct_ov004_0215951c {
    int unknown_0_;
    void* unknown_4_;
    unsigned int unknown_8_0_ : 4;
    unsigned int unknown_8_4_ : 28;
    char unknown_c_[0xc];
    short unknown_18_;
    char unknown_1a_[6];
};

class Struct_ov004_0215951c_2 {
public:
    virtual void inline_ov004_0215951c(); virtual void inline_ov004_0215951c_2(); virtual void inline_ov004_0215951c_3(); virtual void inline_ov004_0215951c_4();
    virtual void inline_ov004_0215951c_5(); virtual void inline_ov004_0215951c_6(); virtual void inline_ov004_0215951c_7(); virtual void inline_ov004_0215951c_8();
    virtual void inline_ov004_0215951c_9(); virtual void inline_ov004_0215951c_10(); virtual void inline_ov004_0215951c_11(); virtual void inline_ov004_0215951c_12();
    virtual void inline_ov004_0215951c_13(); virtual void inline_ov004_0215951c_14(); virtual void inline_ov004_0215951c_15(); virtual void inline_ov004_0215951c_16();
    virtual void inline_ov004_0215951c_17(); virtual void inline_ov004_0215951c_18(); virtual void inline_ov004_0215951c_19(); virtual void inline_ov004_0215951c_20();
    virtual void inline_ov004_0215951c_21(); virtual void inline_ov004_0215951c_22(); virtual void inline_ov004_0215951c_23(); virtual void inline_ov004_0215951c_24();
    virtual void inline_ov004_0215951c_25(); virtual void inline_ov004_0215951c_26(); virtual void inline_ov004_0215951c_27(); virtual void inline_ov004_0215951c_28();
    virtual void inline_ov004_0215951c_29(); virtual void inline_ov004_0215951c_30(); virtual void inline_ov004_0215951c_31(); virtual void inline_ov004_0215951c_32();
    virtual void inline_ov004_0215951c_33(); virtual void inline_ov004_0215951c_34(); virtual void inline_ov004_0215951c_35(); virtual void inline_ov004_0215951c_36();
    virtual void inline_ov004_0215951c_37(); virtual void inline_ov004_0215951c_38(); virtual void inline_ov004_0215951c_39(); virtual void inline_ov004_0215951c_40();
    virtual void inline_ov004_0215951c_41(); virtual void inline_ov004_0215951c_42(); virtual void inline_ov004_0215951c_43(); virtual void inline_ov004_0215951c_44();
    virtual void inline_ov004_0215951c_45(); virtual void inline_ov004_0215951c_46(); virtual void inline_ov004_0215951c_47(); virtual void inline_ov004_0215951c_48();
    virtual void inline_ov004_0215951c_49(); virtual void inline_ov004_0215951c_50(); virtual void inline_ov004_0215951c_51(); virtual void inline_ov004_0215951c_52();
    virtual void inline_ov004_0215951c_53(); virtual void inline_ov004_0215951c_54();
    virtual void inline_ov004_0215951c_55(int arg0);
    int unknown_4_[7];
    void* unknown_20_;
};

// USA: func_ov004_0215951c
extern "C" ARM int func_ov004_0215951c(void* arg0) {
    signed char var0 = GetSelectedDQVCMemberIndex_ov004_02157128(arg0);
    GameState* var1 = GameState::GetInstance();
    GameObject* var2 = GetPartyMemberBaseByIndex_0200ff1c(var1, var0);
    if (!var2) return 0;

    unsigned char* var3 = data_ov004_021707e0;
    var3[0x12] = (unsigned char)var0;

    unsigned char var4[8];
    int var5 = 8;
    unsigned char* var6 = var4;
    unsigned char* var7 = data_ov004_0216fb10;
    do {
        unsigned char var8 = *var7;
        var7++;
        *var6 = var8;
        var6++;
    } while (--var5);

    int var9 = 0x384;
    for (short var10 = 0; var10 < 8; var9++, var10++) {
        int var11 = 3;
        void* var12 = 0;
        int var13 = var4[var10];
        if (var13 != 0xff) {
            Struct_ov004_0215951c* var14 = (Struct_ov004_0215951c*)(*(char**)((char*)var2 + Enum_ov004_0215951c_336) + 0x194);
            Struct_ov004_0215951c* var15 = &var14[var13];
            if (var15) {
                if (var15->unknown_18_ > 0) {
                    unsigned int var16 = var15->unknown_8_0_;
                    if (var16 == 0xb) goto skip;
                    var12 = var15->unknown_4_;
                    if (!var12) goto skip;
                    if (*(signed char*)var12 != 0) var11 = 0xf;
                    else var12 = 0;
                }
            }
        }
    skip:
        Struct_ov004_0215951c_2* var17 = (Struct_ov004_0215951c_2*)FindMenuTextLabel_ov004_02156f04(arg0, var9);
        if (var17) {
            var17->unknown_20_ = var12;
            var17->inline_ov004_0215951c_55(var11);
        }
    }

    void* var18 = FindMenuWindow_ov004_02156f6c(arg0, 0x16);
    if (var18) {
        RedrawMenuWindow_ov023_021f809c(var18, arg0);
    }
    return 0;
}


struct Struct_ov004_02159650 {
    unsigned char unknown_0_[0x12];
    signed char unknown_12_;

    signed char inline_ov004_02159650() const { return unknown_12_; }
};

struct Struct_ov004_02159650_2 { short itemId_0_; unsigned int stockAndPrice_4_; };

struct Struct_ov004_02159650_3 { int pEquipData_0_; char unknown_4_[4]; int unknown_8_; char unknown_c_[0xc]; short itemId_18_; };

extern "C" void InitPartyMemberNoun_020e4bf4(void* noun, int partyMemberIndex);

extern "C" void SetNoun_020e4b34(void* noun, int singularText, int pluralText, int singularIndefiniteArticle, int pluralIndefiniteArticle, int singularDefiniteArticle, int pluralDefiniteArticle, int gender, int isPluralOnly, int isProperName, int hasInitialVowelSound, int isInitialVowelFromText);
extern "C" int GetEquippedItem_02052df8(struct Struct_02052df8* gameObject, int slot);

struct Struct_ov004_0216fbb0 { unsigned int slots_0_[9]; };
extern struct Struct_ov004_0216fbb0 data_ov004_0216fbb0;

struct Struct_ov004_02159650_4 { char unknown_0_[8]; unsigned int category_8_0_ : 4; unsigned int unknown_8_4_ : 28; };
struct Struct_ov004_02159650_5 { unsigned int unknown_0_0_ : 18; unsigned int isCursed_2_2_ : 1; unsigned int unknown_2_3_ : 13; };

// USA: SetDQVCPurchaseMessageParams_ov004_02159650
extern "C" ARM int SetDQVCPurchaseMessageParams_ov004_02159650(void* menu) {
    int messageWindow = GetMessageWindow_020421a0();
    ClearMessageParams_02046380((void*)messageWindow);

    struct ItemTable_0201099c_10* itemTable = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(menu, 5));

    struct Struct_ov004_02159650_3* item = 0;
    struct Struct_ov004_02159650_2* entry = 0;

    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x5b);
    if (cursorIndex >= 0) {
        entry = (struct Struct_ov004_02159650_2*)GetDQVCEntry_ov004_021570a4(menu, cursorIndex & 0xff);
        if (entry != 0 && itemTable != 0) {
            item = ((struct Struct_ov004_02159650_3*)FindItemData_020dedd0(itemTable, entry->itemId_0_));
        }
    }

    signed char buyerMemberIndex = ((Struct_ov004_02159650*)data_ov004_021707e0)->inline_ov004_02159650();
    GameObject* member = GameState::GetInstance()->GetPartyMemberByIndex(buyerMemberIndex);

    if (member != 0) {
        InitPartyMemberNoun_020e4bf4(data_ov004_021707e0 + 0xa0, buyerMemberIndex);
        *(void**)((char*)messageWindow + 0x10) = data_ov004_021707e0 + 0xa0;

        void* memberData = *(void**)((char*)member + 0x150);
        int vocationStringId = (short)(*(int*)((char*)memberData + 0x950));
        int vocationText = ((int)GetGameString((eGameString)(vocationStringId)));
        SetNoun_020e4b34(data_ov004_021707e0 + 0xac, vocationText, vocationText, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        *(void**)((char*)messageWindow + 0x28) = data_ov004_021707e0 + 0xac;
    }

    if (item != 0) {
        int itemNoun = ((int)FindNounInTable_020e5294(data_ov004_021707e0 + 0x8c, item->itemId_18_));
        *(int*)((char*)messageWindow + 0x18) = itemNoun;
    }

    if (member != 0 && item != 0 && item->pEquipData_0_ != 0) {
        struct Struct_ov004_02159650_4* itemView = (struct Struct_ov004_02159650_4*)item;
        unsigned int category = itemView->category_8_0_;
        int isEquipment = category <= 7;
        if (isEquipment) {
            struct Struct_ov004_0216fbb0 equipmentSlots = data_ov004_0216fbb0;
            int equippedItemId = GetEquippedItem_02052df8((struct Struct_02052df8*)member, equipmentSlots.slots_0_[category]);
            if (equippedItemId > 0) {
                struct Struct_ov004_02159650_3* equippedItem = ((struct Struct_ov004_02159650_3*)FindItemData_020dedd0(itemTable, equippedItemId));
                if (equippedItem != 0 && ((struct Struct_ov004_02159650_5*)&equippedItem->unknown_8_)->isCursed_2_2_ != 0) {
                    int equippedItemNoun = ((int)FindNounInTable_020e5294(data_ov004_021707e0 + 0x8c, equippedItemId));
                    *(int*)((char*)messageWindow + 0x18) = equippedItemNoun;
                }
            }
        }
    }

    if (entry != 0) {
        SetMessageNumber_020465c0((struct MessageWindow_020465c0*)messageWindow, 0, data_ov004_021707e0[0x11] * (entry->stockAndPrice_4_ >> 7));
    }

    SetMessageNumber_020465c0((struct MessageWindow_020465c0*)messageWindow, 1, data_ov004_021707e0[0x11]);
    return 0;
}
extern "C" void func_ov023_021f66bc(void* arg0, int arg1, void* arg2);
extern "C" int ShowDQVCPurchaseCountAndTotal_ov004_02159384(void* menu);

struct Struct_ov004_02159888 { short unknown_0_; short unknown_2_; unsigned int unknown_4_0_ : 7; };
struct Struct_ov004_02159888_2 { char unknown_0_[8]; unsigned int unknown_8_0_ : 4; };

// USA: func_ov004_02159888
extern "C" ARM int func_ov004_02159888(void* arg0) {
    int var0 = GetMenuGridCursorIndex_ov004_02156e2c(arg0, 0x5b);
    if (var0 < 0) return 0;

    Struct_ov004_02159888* var1 = (Struct_ov004_02159888*)GetDQVCEntry_ov004_021570a4(arg0, (unsigned char)var0);
    if (!var1) return 0;

    if (data_ov004_021707e0[0x11] >= var1->unknown_4_0_) return 0;

    void* var2 = GetParty_02010828(GameState::GetInstance());
    unsigned int var3 = *(unsigned int*)((char*)var1 + 4) >> 7;
    if (*(unsigned int*)((char*)var2 + 0xf6c) < (data_ov004_021707e0[0x11] + 1) * var3) return 0;

    struct ItemTable_0201099c_10* var4 = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(arg0, 5));
    if (!var4) return 0;

    struct Struct_ov004_02159888_2* var5 = ((struct Struct_ov004_02159888_2*)FindItemData_020dedd0(var4, *(short*)(data_ov004_021707e0 + 0xe)));
    if (!var5) return 0;

    unsigned int var6 = ((unsigned int)GetDQVCItemRemainingCapacity_ov004_0215799c(var2, var1->unknown_0_, (int)var5->unknown_8_0_, *(short*)(data_ov004_021707e0 + 0x3a)));
    if (data_ov004_021707e0[0x11] >= var6) return 0;

    data_ov004_021707e0[0x11] = data_ov004_021707e0[0x11] + 1;
    func_ov023_021f66bc(arg0, 0x25b, (void*)1);
    ShowDQVCPurchaseCountAndTotal_ov004_02159384(arg0);
    return 0;
}

// USA: func_ov004_021599b4
extern "C" ARM int func_ov004_021599b4(void* arg0) {
    int var0 = GetMenuGridCursorIndex_ov004_02156e2c(arg0, 0x5b);
    if (var0 < 0) {
        return 0;
    }
    void* var1 = GetDQVCEntry_ov004_021570a4(arg0, (unsigned char)var0);
    if (!var1) {
        return 0;
    }
    unsigned char* var2 = data_ov004_021707e0;
    unsigned char var3 = var2[0x11];
    if (var3 <= 1) {
        return 0;
    }
    var2[0x11] = var3 - 1;
    func_ov023_021f66bc(arg0, 0x25c, (void*)1);
    ShowDQVCPurchaseCountAndTotal_ov004_02159384(arg0);
    return 0;
}


struct Struct_ov004_02159a2c { char unknown_0_[0x32]; short unknown_32_[4]; short unknown_3a_; };

struct Struct_ov004_0216fb50 { int unknown_0_[4]; };
extern Struct_ov004_0216fb50 data_ov004_0216fb50;
struct Struct_ov004_02159a2c_2 { char unknown_0_[8]; unsigned int unknown_8_0_ : 4; };
extern "C" int GetEquipRestrictions_020dd4c4(int, struct ItemData_020dd4c4_3*);
extern "C" int func_ov004_02159bcc(void* arg0);

// USA: func_ov004_02159a2c
extern "C" ARM int func_ov004_02159a2c(void* arg0) {
    int var0;
    GameState::GetInstance();
    int var1 = GetMenuGridCursorIndex_ov004_02156e2c(arg0, 0x5b);
    if (var1 < 0) return 0;
    void* var2 = GetDQVCEntry_ov004_021570a4(arg0, var1 & 0xff);
    if (!var2) return 0;
    struct ItemTable_0201099c_10* var3 = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(arg0, 5));
    if (!var3) return 0;
    struct Struct_ov004_02159a2c_2* var4 = ((struct Struct_ov004_02159a2c_2*)FindItemData_020dedd0(var3, *(short*)var2));
    if (!var4) return 0;

    int var5 = var4->unknown_8_0_ <= 7;
    if (var5) {
        Struct_ov004_0216fb50 var6 = data_ov004_0216fb50;
        Struct_ov004_02159a2c* var7 = ((Struct_ov004_02159a2c*)data_ov004_021707e0);
        int var8 = var7->unknown_3a_;
        for (var0 = 0; var0 < var8; var0++) {
            var6.unknown_0_[var0] = var7->unknown_32_[var0];
        }
        int var9;
        for (var9 = 0; var9 < var8; var9++) {
            if (!GetEquipRestrictions_020dd4c4((signed char)var6.unknown_0_[var9], (ItemData_020dd4c4_3*)var4)) break;
        }
        if (var9 == var8) {
            func_ov004_02159bcc(arg0);
        } else {
            QueueMenuScriptEntry_ov011_021848a0(arg0, 0x38b);
        }
    } else {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x2384);
    }
    return 0;
}

#undef data_ov004_0216fb50
#undef func_ov004_02159bcc

// USA: func_ov004_02159b74
extern "C" ARM int func_ov004_02159b74(void* arg0) {
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x2368);
    return 0;
}

// USA: func_ov004_02159b8c
extern "C" ARM int func_ov004_02159b8c(void* arg0) {
    GetParty_02010828(GameState::GetInstance());
    short var0 = *(short*)(((char*)data_ov004_021707e0) + 0x3a);
    int var1 = 0x38d;
    var1 += var0 & 0xff;
    QueueMenuScriptEntry_ov011_021848a0(arg0, var1);
    return 0;
}


struct Struct_ov004_02159bcc {
    SafeAllocator unknown_0_;
    unsigned char unknown_14_[0x18];
    ItemTable_0201099c_10* unknown_2c_;
    void* unknown_30_;
    int unknown_34_;
};
extern "C" void* InitItemTable_020de824(void* itemTable);
extern "C" void ResetItemContext_0207cbe8(char* itemContext);
extern "C" void DestroyItemContext_0207cc0c(char* itemContext);
extern "C" int AddItemToEquipmentBag_0207d134(struct ItemContext_0207d134*, short, int);

// USA: func_ov004_02159bcc
extern "C" ARM int func_ov004_02159bcc(void* arg0) {
    struct ItemTable_0201099c_10* var0 = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(arg0, 5));
    if (var0 == NULL) return 0;
    struct ItemData_0201099c_9* var1 = FindItemData_020dedd0(var0, *(short*)(((char*)data_ov004_021707e0) + 0xe));
    if (var1 == NULL) return 0;
    int var2 = ((int)FindNounInTable_020e5294(((char*)data_ov004_021707e0) + 0x8c, *(short*)((char*)var1 + 0x18)));
    *(int*)((char*)(int)GetMessageWindow_020421a0() + 0x18) = var2;
    ((char*)data_ov004_021707e0)[0x12] = (char)0xff;
    if (*(unsigned char*)(((char*)data_ov004_021707e0) + 0x47) == 0) {
        ItemTable_0201099c_10* var3 = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(arg0, 5));
        if (var3 != NULL) {
            Struct_ov004_02159bcc var4;
            InitItemTable_020de824(var4.unknown_14_);
            ResetItemContext_0207cbe8((char*)&var4);
            ResetItemContext_0207cbe8((char*)&var4);
            var4.unknown_2c_ = var3;
            AddItemToEquipmentBag_0207d134((ItemContext_0207d134*)(&var4), *(short*)(((char*)data_ov004_021707e0) + 0xe), *(signed char*)(((char*)data_ov004_021707e0) + 0x11));
            DestroyItemContext_0207cc0c((char*)&var4);
        }
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x38c);
        ((char*)data_ov004_021707e0)[R(0xa9, 0x9d)] = 0;
        return 0;
    }
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x2379);
    return 0;
}

#undef func_ov004_02159bcc

extern "C" void InitEquipStatComparison_020dd7ac(void* comparison);
extern "C" void func_020ddaf4(int arg0, int arg1, int arg2, int arg3, int arg4, int arg5);
extern "C" void func_ov023_021fbdf4(struct Struct_ov004_02158bd4* arg0, int arg1);

typedef void (*Type_01ff8b48_11)(void*, int);
struct Struct_ov004_02159ce0 { char unknown_0_[0xe0]; Type_01ff8b48_11 pSetValue_e0_; };
struct Struct_ov004_02159ce0_2 { Struct_ov004_02159ce0* pVtable_0_; };

typedef void (*Type_01ff8b48_12)(void*, int);
struct Struct_ov004_02159ce0_3 { char unknown_0_[0xd8]; Type_01ff8b48_12 pSetColor_d8_; };
struct Struct_ov004_02159ce0_4 { Struct_ov004_02159ce0_3* pVtable_0_; };

struct Struct_ov004_02159ce0_5 { char unknown_0_[0x20]; int pText_20_; };
struct Struct_ov004_02159ce0_6 { char unknown_0_[0x38]; short stringId_38_; };

struct Struct_ov004_02159ce0_7 { unsigned int category_0_0_ : 4; unsigned int unknown_0_4_ : 28; };

// USA: ShowDQVCBuyerEquipComparison_ov004_02159ce0
extern "C" ARM int ShowDQVCBuyerEquipComparison_ov004_02159ce0(void* menu) {
    int memberIndex = GetSelectedDQVCMemberIndex_ov004_02157128(menu);
    ItemTable_0201099c_10* itemTable = (ItemTable_0201099c_10*)((void*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    if (!itemTable) return 0;

    short itemId = *(short*)(data_ov004_021707e0 + 0xe);
    ItemData_0201099c_9* item = FindItemData_020dedd0(itemTable, itemId);
    if (!item) return 0;

    EquipStatComparison_020dd7ac comparison;
    InitEquipStatComparison_020dd7ac(&comparison);
    int statLabelIndex = 1;
    unsigned int category = ((Struct_ov004_02159ce0_7*)((char*)item + 8))->category_0_0_;

    unsigned short currentStat, newStat;
    if (category == 0) {
        func_020ddaf4((int)&comparison, memberIndex, (int)item, 0, (int)&currentStat, (int)&newStat);
    } else {
        func_020ddaf4((int)&comparison, memberIndex, (int)item, statLabelIndex, (int)&currentStat, (int)&newStat);
        statLabelIndex = 3;
    }

    Struct_ov004_02159ce0_5* itemNameLabel = (Struct_ov004_02159ce0_5*)FindMenuTextLabel_ov004_02156f04(menu, 0x3e8);
    if (itemNameLabel) itemNameLabel->pText_20_ = *(int*)((char*)item + 4);

    Struct_ov004_02159ce0_6* statLabel = (Struct_ov004_02159ce0_6*)FindMenuTextLabel_ov004_02156f04(menu, 0x3ea);
    if (statLabel) statLabel->stringId_38_ = (short)(statLabelIndex + 0xb);

    if (GetEquipRestrictions_020dd4c4((int)((void*)memberIndex), (ItemData_020dd4c4_3*)item) != 0) {
        func_ov023_021f65d4(menu, 0x3eb, 8);
        func_ov023_021f65d4(menu, 0x3ec, 8);
        func_ov023_021f65d4(menu, 0x3ed, 8);
        func_ov023_021f6600(menu, 0x3ee, 8);
    } else {
        Struct_ov004_02159ce0_2* currentStatNumber = (Struct_ov004_02159ce0_2*)FindMenuNumber_ov004_02156f38(menu, 0x3eb);
        if (currentStatNumber) currentStatNumber->pVtable_0_->pSetValue_e0_(currentStatNumber, currentStat);

        Struct_ov004_02159ce0_2* newStatNumber = (Struct_ov004_02159ce0_2*)FindMenuNumber_ov004_02156f38(menu, 0x3ed);
        if (newStatNumber) newStatNumber->pVtable_0_->pSetValue_e0_(newStatNumber, newStat);

        Struct_ov004_02159ce0_4* currentStatObject = (Struct_ov004_02159ce0_4*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(menu)), 0x3eb);
        if (currentStatObject) currentStatObject->pVtable_0_->pSetColor_d8_(currentStatObject, 0xf);

        if (currentStat == newStat) {
            Struct_ov004_02159ce0_4* equalStatObject = (Struct_ov004_02159ce0_4*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(menu)), 0x3ed);
            if (equalStatObject) equalStatObject->pVtable_0_->pSetColor_d8_(equalStatObject, 0xf);
        } else if (currentStat < newStat) {
            Struct_ov004_02159ce0_4* raisedStatObject = (Struct_ov004_02159ce0_4*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(menu)), 0x3ed);
            if (raisedStatObject) raisedStatObject->pVtable_0_->pSetColor_d8_(raisedStatObject, 0x5);
        } else {
            Struct_ov004_02159ce0_4* loweredStatObject = (Struct_ov004_02159ce0_4*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(menu)), 0x3ed);
            if (loweredStatObject) loweredStatObject->pVtable_0_->pSetColor_d8_(loweredStatObject, 0x9);
        }

        func_ov023_021f6600(menu, 0x3eb, 8);
        func_ov023_021f6600(menu, 0x3ec, 8);
        func_ov023_021f6600(menu, 0x3ed, 8);
        func_ov023_021f65d4(menu, 0x3ee, 8);
    }

    Struct_ov004_02159ce0_2* window = (Struct_ov004_02159ce0_2*)FindMenuWindow_ov004_02156f6c(menu, 0x17);
    if (window) RedrawMenuWindow_ov023_021f809c(window, menu);

    void* itemInfoPanel = func_ov004_02157054(menu, 7);
    if (itemInfoPanel) {
        func_ov023_021fbdf4((Struct_ov004_02158bd4*)itemInfoPanel, memberIndex);
        data_ov004_021707e0[0x9c] = 0;
    }

    return 0;
}

extern "C" int func_ov004_0215951c(void*);
extern "C" int ShowDQVCBuyerEquipComparison_ov004_02159ce0(void*);

// USA: func_ov004_02159fb0
extern "C" ARM int func_ov004_02159fb0(int arg0) {
    func_ov004_0215951c((void*)arg0);
    ShowDQVCBuyerEquipComparison_ov004_02159ce0((void*)arg0);
    return 0;
}

struct Struct_ov004_02159fcc { unsigned int unknown_0_0_ : 27; unsigned int isEquippableByMale_3_3_ : 1; unsigned int isEquippableByFemale_3_4_ : 1; unsigned int isGenderLockedWithAward_3_5_ : 1; unsigned int unknown_3_6_ : 2; };
struct Struct_ov000_0215767c_10 { int unknown_0_; Struct_ov004_02159fcc unknown_4_; };
struct Struct_ov000_0215767c_8 { Struct_ov000_0215767c_10* unknown_0_; void* unknown_4_; unsigned int category_8_0_ : 4; unsigned int unknown_8_4_ : 14; unsigned int isCursed_a_2_ : 1; unsigned int unknown_a_3_ : 13; char unknown_c_[12]; short itemId_18_; char unknown_1a_[6]; };
struct Struct_ov004_02159fcc_2 { char unknown_0_[0x194]; Struct_ov000_0215767c_8 equipment_194_[24]; char unknown_494_[8]; unsigned char gender_49c_0_ : 1; unsigned char unknown_49c_1_ : 7; };
enum { Enum_ov004_021570f0_336_2 = 0x150, Enum_ov004_021570f0_16 = 0x10 };
struct Struct_ov004_02159fcc_3 { char unknown_0_[Enum_ov004_021570f0_336_2]; Struct_ov004_02159fcc_2* unknown_150_; };
struct Struct_ov004_02159fcc_4 { char unknown_0_[0xe]; short purchaseItemId_e_; char unknown_10_[0x2c]; short selectedMemberIndex_3c_; char unknown_3e_[0x4e]; char itemNames_8c_[Enum_ov004_021570f0_16]; unsigned char isPanelMemberCleared_9c_; };
struct Struct_ov004_0216fbf8 { int slots_0_[9]; };
struct Struct_ov004_0216fb18 { unsigned char recordIndices_0_[8]; };
struct Struct_ov004_02159fcc_5 { char unknown_0_[0x18]; void* pItemNoun_18_; };
extern Struct_ov004_0216fbf8 data_ov004_0216fbf8;
extern Struct_ov004_0216fb18 data_ov004_0216fb18;
extern "C" int SetDQVCPurchaseMessageParams_ov004_02159650(void*);

extern "C" int EquipPurchasedDQVCItem_ov004_02157a28(void*, int);

static inline Struct_ov004_02159fcc_2* inline_ov004_02159fcc(Struct_ov004_02159fcc_3* arg0) { return arg0->unknown_150_; }

// USA: TryEquipPurchasedDQVCItem_ov004_02159fcc
extern "C" ARM int TryEquipPurchasedDQVCItem_ov004_02159fcc(void* menu) {
    int memberIndex = GetSelectedDQVCMemberIndex_ov004_02157128(menu);
    ((Struct_ov004_02159fcc_4*)data_ov004_021707e0)->selectedMemberIndex_3c_ = memberIndex;
    func_0202ae18();
    GameObject* member = GetPartyMemberBaseByIndex_0200ff1c(GameState::GetInstance(), memberIndex);
    if (!member) return 0;
    ItemTable_0201099c_10* itemTable = ((ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    if (!itemTable) return 0;
    Struct_ov000_0215767c_8* item = ((Struct_ov000_0215767c_8*)FindItemData_020dedd0(itemTable, ((Struct_ov004_02159fcc_4*)data_ov004_021707e0)->purchaseItemId_e_));
    if (!item) return 0;
    unsigned int category = item->category_8_0_;
    if (GetEquipRestrictions_020dd4c4(memberIndex, (ItemData_020dd4c4_3*)item)) {
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x392);
        return 0;
    }
    Struct_ov004_0216fbf8 equipmentSlots = data_ov004_0216fbf8;
    int equippedItemId = GetEquippedItem_02052df8((Struct_02052df8*)member, equipmentSlots.slots_0_[item->category_8_0_]);
    if (equippedItemId > 0) {
        Struct_ov000_0215767c_8* equippedItem = ((Struct_ov000_0215767c_8*)FindItemData_020dedd0(itemTable, equippedItemId));
        if (equippedItem && equippedItem->isCursed_a_2_) {
            SetDQVCPurchaseMessageParams_ov004_02159650(menu);
            Struct_ov004_02159fcc_5* messageWindow = ((Struct_ov004_02159fcc_5*)GetMessageWindow_020421a0());
            messageWindow->pItemNoun_18_ = FindNounInTable_020e5294(((Struct_ov004_02159fcc_4*)data_ov004_021707e0)->itemNames_8c_, equippedItem->itemId_18_);
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x23b6);
            return 0;
        }
    }
    if (category == 7 && GetEquippedItem_02052df8((Struct_02052df8*)member, 9) == 0x4680) {
        int hasCrossGenderEquipment;
        if (!member) hasCrossGenderEquipment = 0;
        else {
            Struct_ov004_0216fb18 recordIndices = data_ov004_0216fb18;
            unsigned char isEquippableByGender[2];
            for (unsigned char i = 0; i < 8; i++) {
                unsigned char recordIndex = recordIndices.recordIndices_0_[i];
                if (recordIndex == 0xff) break;
                Struct_ov000_0215767c_8* equipmentRecord;
                Struct_ov004_02159fcc_2* memberData = inline_ov004_02159fcc((Struct_ov004_02159fcc_3*)member);
                equipmentRecord = &memberData->equipment_194_[recordIndex];
                if (equipmentRecord && equipmentRecord->itemId_18_ >= 0) {
                    Struct_ov000_0215767c_10* equipData = equipmentRecord->unknown_0_;
                    if (equipData && !equipData->unknown_4_.isGenderLockedWithAward_3_5_) {
                        unsigned int isEquippableByMale = equipData->unknown_4_.isEquippableByMale_3_3_ ? 1 : 0;
                        isEquippableByGender[0] = isEquippableByMale;
                        isEquippableByGender[1] = equipData->unknown_4_.isEquippableByFemale_3_4_ ? 1 : 0;
                        if (!isEquippableByGender[memberData->gender_49c_0_]) {
                            hasCrossGenderEquipment = 1;
                            goto checked;
                        }
                    }
                }
            }
            hasCrossGenderEquipment = 0;
        }
    checked:
        if (hasCrossGenderEquipment) {
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x23b5);
            return 0;
        }
    }
    Struct_ov004_02158bd4* itemInfoPanel = ((Struct_ov004_02158bd4*)func_ov004_02157054(menu, 7));
    if (itemInfoPanel) {
        func_ov023_021fbdf4(itemInfoPanel, -1);
        ((Struct_ov004_02159fcc_4*)data_ov004_021707e0)->isPanelMemberCleared_9c_ = 1;
    }
    return EquipPurchasedDQVCItem_ov004_02157a28(menu, 0);
}
extern "C" void* ClearSelectedDQVCSaleItem_ov004_0215a2f8(void*);
extern "C" void func_ov023_021f65d4(void* arg0, int arg1, int arg2);

// USA: func_ov004_0215a294
extern "C" ARM int func_ov004_0215a294(void* arg0) {
    GameState* var0 = GameState::GetInstance();
    GetParty_02010828(var0);
    unsigned char* var1 __attribute__((aligned(4))) = data_ov004_021707e0;
    unsigned char var2 = (unsigned char)*(short*)(var1 + 0x3a);
    short var3 = 0x396;
    short var4 = *(short*)(var1 + 0x32);
    *(short*)(var1 + 0x3c) = var4;
    QueueMenuScriptEntry_ov011_021848a0(arg0, var3 + var2);
    ClearSelectedDQVCSaleItem_ov004_0215a2f8(data_ov004_021707e0);
    func_ov023_021f65d4(arg0, 2, 8);
    return 0;
}

// USA: ClearSelectedDQVCSaleItem_ov004_0215a2f8
extern "C" ARM void* ClearSelectedDQVCSaleItem_ov004_0215a2f8(void* screen) {
	*(short*)((char*)screen + 0x6c) = -1;
	*(char*)((char*)screen + 0x6e) = 0;
	*(char*)((char*)screen + 0x6f) = 0;
	*(char*)((char*)screen + 0x70) = -1;
	*(int*)((char*)screen + 0x74) = -1;
	*(int*)((char*)screen + 0x78) = 0;
	return screen;
}

class Struct_ov004_0215a31c {
public:
    virtual void inline_ov004_0215a31c(); virtual void inline_ov004_0215a31c_2(); virtual void inline_ov004_0215a31c_3(); virtual void inline_ov004_0215a31c_4();
    virtual void inline_ov004_0215a31c_5(); virtual void inline_ov004_0215a31c_6(); virtual void inline_ov004_0215a31c_7(); virtual void inline_ov004_0215a31c_8();
    virtual void inline_ov004_0215a31c_9(); virtual void inline_ov004_0215a31c_10(); virtual void inline_ov004_0215a31c_11(); virtual void inline_ov004_0215a31c_12();
    virtual void inline_ov004_0215a31c_13(); virtual void inline_ov004_0215a31c_14(); virtual void inline_ov004_0215a31c_15(); virtual void inline_ov004_0215a31c_16();
    virtual void inline_ov004_0215a31c_17(); virtual void inline_ov004_0215a31c_18(); virtual void inline_ov004_0215a31c_19(); virtual void inline_ov004_0215a31c_20();
    virtual void inline_ov004_0215a31c_21(); virtual void inline_ov004_0215a31c_22(); virtual void inline_ov004_0215a31c_23(); virtual void inline_ov004_0215a31c_24();
    virtual void inline_ov004_0215a31c_25(); virtual void inline_ov004_0215a31c_26(); virtual void inline_ov004_0215a31c_27(); virtual void inline_ov004_0215a31c_28();
    virtual void inline_ov004_0215a31c_29(); virtual void inline_ov004_0215a31c_30(); virtual void inline_ov004_0215a31c_31(); virtual void inline_ov004_0215a31c_32();
    virtual void inline_ov004_0215a31c_33(); virtual void inline_ov004_0215a31c_34(); virtual void inline_ov004_0215a31c_35(); virtual void inline_ov004_0215a31c_36();
    virtual void inline_ov004_0215a31c_37(); virtual void inline_ov004_0215a31c_38(); virtual void inline_ov004_0215a31c_39(); virtual void inline_ov004_0215a31c_40();
    virtual void inline_ov004_0215a31c_41(); virtual void inline_ov004_0215a31c_42(); virtual void inline_ov004_0215a31c_43(); virtual void inline_ov004_0215a31c_44();
    virtual void inline_ov004_0215a31c_45(); virtual void inline_ov004_0215a31c_46(); virtual void inline_ov004_0215a31c_47(); virtual void inline_ov004_0215a31c_48();
    virtual void inline_ov004_0215a31c_49(); virtual void inline_ov004_0215a31c_50(); virtual void inline_ov004_0215a31c_51(); virtual void inline_ov004_0215a31c_52();
    virtual void inline_ov004_0215a31c_53(); virtual void inline_ov004_0215a31c_54();
    virtual void inline_ov004_0215a31c_55(int arg0);
    virtual void inline_ov004_0215a31c_56();
    virtual void inline_ov004_0215a31c_57(int arg0);
    char unknown_4_[8];
    unsigned char flags_c_;
    char unknown_d_[0x13];
    void* pText_20_;
};

struct Struct_ov004_0215a31c_2 {
    char unknown_0_[0x5c];
    short page_5c_;
    short pageCount_5e_;
};

struct Struct_ov004_0215a31c_3 {
    char unknown_0_[4];
    void* pName_4_;
};
struct ItemBag_020a0b8c;
extern "C" int CountUsedBagSlots_020a0b8c(ItemBag_020a0b8c* bag);
extern "C" int func_02053c6c(unsigned char*);
extern "C" int GetPartyMemberHPColor_020dcc98(signed char partyMemberIndex);
extern "C" void SetMenuGridCursorRow_ov023_021f9ba8(Struct_ov004_0215a31c_2* grid, int row);
extern "C" void* FindMenuItemInfoPanel_ov004_02157088(void* menu, int id);
extern "C" void SetItemInfoPanelItem_ov023_021dcae0(struct ItemInfoPanel_ov003_02178910*, int);

// USA: ShowDQVCSaleOwnerItems_ov004_0215a31c
extern "C" ARM int ShowDQVCSaleOwnerItems_ov004_0215a31c(void* menu) {
    signed char memberIndex = GetSelectedDQVCMemberIndex_ov004_02157128(menu);
    ItemTable_0201099c_10* itemTable = ((ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    StringList_02072a68_2* stringList = ((StringList_02072a68_2*)FindMenuStringList_ov004_02157018(menu, 3));
    short* itemIds;
    Struct_ov004_0215a31c_2* grid = ((Struct_ov004_0215a31c_2*)FindMenuGrid_ov004_02156ed0(menu, 0x63));
    int i;
    int j;

    if (memberIndex == -1) {
        unsigned char* party = (unsigned char*)GetParty_02010828(GameState::GetInstance());
        if (!party) return 0;
        itemIds = (short*)(party + 0xc);
        signed char* counts = (signed char*)(party + 0x13c);
        Struct_ov004_0215a31c* label = ((Struct_ov004_0215a31c*)FindMenuTextLabel_ov004_02156f04(menu, 0x454));
        if (label) {
            label->pText_20_ = FindStringInList_02072a68(stringList, 0xb);
        }
        short page = grid->page_5c_;
        short pageCount = grid->pageCount_5e_;
        if (!(page > 0 && pageCount > 0)) {
            page = 0;
            pageCount = (CountUsedBagSlots_020a0b8c((ItemBag_020a0b8c*)party) - 1) / 8 + 1;
            if (pageCount < 1) pageCount = 1;
            grid->page_5c_ = 0;
            grid->pageCount_5e_ = pageCount;
        }
        itemIds += page * 8;
        label = ((Struct_ov004_0215a31c*)FindMenuTextLabel_ov004_02156f04(menu, 0x458));
        if (label) label->flags_c_ &= ~8;
        ((Struct_ov004_0215a31c*)FindMenuNumber_ov004_02156f38(menu, 0x456))->inline_ov004_0215a31c_57(page + 1);
        ((Struct_ov004_0215a31c*)FindMenuNumber_ov004_02156f38(menu, 0x457))->inline_ov004_0215a31c_57(pageCount);
        func_ov023_021f6600(menu, 0x456, 8);
        func_ov023_021f6600(menu, 0x457, 8);
        func_ov023_021f6600(menu, 0x469, 8);
        func_ov023_021f6600(menu, 0x46a, 8);
        for (i = 0; i < 8; i++) {
            func_ov023_021f6600(menu, i + 0x459, 8);
            func_ov023_021f6600(menu, i + 0x461, 8);
            ((Struct_ov004_0215a31c*)FindMenuNumber_ov004_02156f38(menu, i + 0x461))->inline_ov004_0215a31c_57(counts[i]);
        }
    } else {
        GameObject* member = GetPartyMemberBaseByIndex_0200ff1c(GameState::GetInstance(), memberIndex);
        if (!member) return 0;
        itemIds = (short*)(((unsigned char*)func_02053c6c((unsigned char*)member)) + 0x454);
        Struct_ov004_0215a31c* label = ((Struct_ov004_0215a31c*)FindMenuTextLabel_ov004_02156f04(menu, 0x454));
        if (label) {
            label->pText_20_ = member->baseStats_;
            label->inline_ov004_0215a31c_55(GetPartyMemberHPColor_020dcc98(memberIndex));
        }
        label = ((Struct_ov004_0215a31c*)FindMenuTextLabel_ov004_02156f04(menu, 0x458));
        if (label) label->flags_c_ |= 8;
        func_ov023_021f65d4(menu, 0x456, 8);
        func_ov023_021f65d4(menu, 0x457, 8);
        func_ov023_021f65d4(menu, 0x469, 8);
        func_ov023_021f65d4(menu, 0x46a, 8);
        for (j = 0; j < 8; j++) {
            func_ov023_021f65d4(menu, j + 0x459, 8);
            func_ov023_021f65d4(menu, j + 0x461, 8);
        }
    }

    for (j = 0; j < 8; j++) {
        Struct_ov004_0215a31c_3* item = ((Struct_ov004_0215a31c_3*)FindItemData_020dedd0(itemTable, itemIds[j]));
        Struct_ov004_0215a31c* nameLabel = ((Struct_ov004_0215a31c*)FindMenuTextLabel_ov004_02156f04(menu, j + 0x44c));
        if (!item) {
            nameLabel->flags_c_ |= 8;
            func_ov023_021f65d4(menu, j + 0x459, 8);
            func_ov023_021f65d4(menu, j + 0x461, 8);
            SetMenuGridCell_ov023_021f9b30((MenuGrid_ov004_02153e20*)grid, 0, (unsigned short)j, 0);
        } else {
            void* itemName = item->pName_4_ ? item->pName_4_ : 0;
            if (nameLabel) {
                nameLabel->flags_c_ &= ~8;
                nameLabel->pText_20_ = itemName;
                SetMenuGridCell_ov023_021f9b30((MenuGrid_ov004_02153e20*)grid, (unsigned short)(j + 0x44c), (unsigned short)j, 0);
            }
        }
    }
    SetMenuGridCursorRow_ov023_021f9ba8(grid, 0);
    void* window = FindMenuWindow_ov004_02156f6c(menu, 0x17);
    if (window) RedrawMenuWindow_ov023_021f809c(window, menu);
    void* itemInfoPanel = FindMenuItemInfoPanel_ov004_02157088(menu, 7);
    if (itemInfoPanel) SetItemInfoPanelItem_ov023_021dcae0((ItemInfoPanel_ov003_02178910*)itemInfoPanel, -1);
    return 0;
}
extern "C" int IsDQVCSaleEquipmentBagShown_ov004_021571d8(int menu);
extern "C" void* GetEquipmentBagItemIds_0207c5f8(unsigned char*, unsigned int);
extern "C" void* GetEquipmentBagCounts_0207c60c(void*, unsigned int);
extern "C" void func_ov023_021f65d4(void* arg0, int arg1, int arg2);

struct Struct_ov004_0215a738 {
    char unknown_0_[0x20];
    short* unknown_20_;
    unsigned short unknown_24_;
    unsigned short unknown_26_;
    char unknown_28_[0x34];
    short page_5c_;
    short pageCount_5e_;
};

struct Struct_ov004_0215a738_2 {
    char unknown_0_[4];
    int pName_4_;
};

struct Struct_ov004_0215a738_3 {
    char unknown_0_[0xc];
    unsigned char flags_c_;
    char unknown_d_[0x13];
    int pText_20_;
};

class Struct_ov004_0215a738_4 {
public:
    virtual void inline_ov004_0215a738(); virtual void inline_ov004_0215a738_2(); virtual void inline_ov004_0215a738_3(); virtual void inline_ov004_0215a738_4();
    virtual void inline_ov004_0215a738_5(); virtual void inline_ov004_0215a738_6(); virtual void inline_ov004_0215a738_7(); virtual void inline_ov004_0215a738_8();
    virtual void inline_ov004_0215a738_9(); virtual void inline_ov004_0215a738_10(); virtual void inline_ov004_0215a738_11(); virtual void inline_ov004_0215a738_12();
    virtual void inline_ov004_0215a738_13(); virtual void inline_ov004_0215a738_14(); virtual void inline_ov004_0215a738_15(); virtual void inline_ov004_0215a738_16();
    virtual void inline_ov004_0215a738_17(); virtual void inline_ov004_0215a738_18(); virtual void inline_ov004_0215a738_19(); virtual void inline_ov004_0215a738_20();
    virtual void inline_ov004_0215a738_21(); virtual void inline_ov004_0215a738_22(); virtual void inline_ov004_0215a738_23(); virtual void inline_ov004_0215a738_24();
    virtual void inline_ov004_0215a738_25(); virtual void inline_ov004_0215a738_26(); virtual void inline_ov004_0215a738_27(); virtual void inline_ov004_0215a738_28();
    virtual void inline_ov004_0215a738_29(); virtual void inline_ov004_0215a738_30(); virtual void inline_ov004_0215a738_31(); virtual void inline_ov004_0215a738_32();
    virtual void inline_ov004_0215a738_33(); virtual void inline_ov004_0215a738_34(); virtual void inline_ov004_0215a738_35(); virtual void inline_ov004_0215a738_36();
    virtual void inline_ov004_0215a738_37(); virtual void inline_ov004_0215a738_38(); virtual void inline_ov004_0215a738_39(); virtual void inline_ov004_0215a738_40();
    virtual void inline_ov004_0215a738_41(); virtual void inline_ov004_0215a738_42(); virtual void inline_ov004_0215a738_43(); virtual void inline_ov004_0215a738_44();
    virtual void inline_ov004_0215a738_45(); virtual void inline_ov004_0215a738_46(); virtual void inline_ov004_0215a738_47(); virtual void inline_ov004_0215a738_48();
    virtual void inline_ov004_0215a738_49(); virtual void inline_ov004_0215a738_50(); virtual void inline_ov004_0215a738_51(); virtual void inline_ov004_0215a738_52();
    virtual void inline_ov004_0215a738_53(); virtual void inline_ov004_0215a738_54(); virtual void inline_ov004_0215a738_55(); virtual void inline_ov004_0215a738_56();
    virtual void inline_ov004_0215a738_57(int arg0);
};

// USA: ShowDQVCSaleItemPage_ov004_0215a738
extern "C" ARM int ShowDQVCSaleItemPage_ov004_0215a738(void* menu) {
    short page;
    short pageCount;
    GameState* gameState = GameState::GetInstance();
    unsigned char* party = (unsigned char*)GetParty_02010828(gameState);
    if (!party) return 0;
    Struct_ov004_0215a738* grid = ((Struct_ov004_0215a738*)FindMenuGrid_ov004_02156ed0(menu, 0x63));
    page = grid->page_5c_;
    pageCount = grid->pageCount_5e_;
    short* itemIds;
    signed char* counts;
    if (IsDQVCSaleEquipmentBagShown_ov004_021571d8((int)menu)) {
        int categoryIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x65);
        if (categoryIndex < 0) return 0;
        itemIds = (short*)GetEquipmentBagItemIds_0207c5f8(party + 0x1d4, *(data_ov004_021707e0 + categoryIndex + 0x7c));
        counts = (signed char*)GetEquipmentBagCounts_0207c60c(party + 0x1d4, *(data_ov004_021707e0 + categoryIndex + 0x7c));
    } else {
        if (((int)GetSelectedDQVCMemberIndex_ov004_02157128(menu)) >= 0) return 0;
        itemIds = (short*)(party + 0xc);
        counts = (signed char*)(party + 0x13c);
    }
    ItemTable_0201099c_10* itemTable = (ItemTable_0201099c_10*)((void*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    for (int i = 0; i < 8; i++) {
        int itemIndex = i + page * 8;
        Struct_ov004_0215a738_2* item = ((Struct_ov004_0215a738_2*)FindItemData_020dedd0(itemTable, itemIds[itemIndex]));
        Struct_ov004_0215a738_3* nameLabel = ((Struct_ov004_0215a738_3*)FindMenuTextLabel_ov004_02156f04(menu, i + 0x44c));
        if (item == 0) {
            nameLabel->flags_c_ |= 8;
            SetMenuGridCell_ov023_021f9b30((MenuGrid_ov004_02153e20*)grid, 0, (unsigned short)i, (unsigned short)0);
            func_ov023_021f65d4(menu, i + 0x459, 8);
            func_ov023_021f65d4(menu, i + 0x461, 8);
        } else {
            int itemName = item->pName_4_ ? item->pName_4_ : 0;
            if (nameLabel) {
                nameLabel->flags_c_ &= ~8;
                nameLabel->pText_20_ = itemName;
                SetMenuGridCell_ov023_021f9b30((MenuGrid_ov004_02153e20*)grid, i + 0x44c, (unsigned short)i, (unsigned short)0);
                func_ov023_021f6600(menu, i + 0x459, 8);
                func_ov023_021f6600(menu, i + 0x461, 8);
                ((Struct_ov004_0215a738_4*)FindMenuNumber_ov004_02156f38(menu, i + 0x461))->inline_ov004_0215a738_57(counts[itemIndex]);
            }
        }
    }
    ((Struct_ov004_0215a738_4*)FindMenuNumber_ov004_02156f38(menu, 0x456))->inline_ov004_0215a738_57(page + 1);
    ((Struct_ov004_0215a738_4*)FindMenuNumber_ov004_02156f38(menu, 0x457))->inline_ov004_0215a738_57(pageCount);
    func_ov023_021f6600(menu, 0x456, 8);
    func_ov023_021f6600(menu, 0x457, 8);
    func_ov023_021f6600(menu, 0x469, 8);
    func_ov023_021f6600(menu, 0x46a, 8);
    void* window = FindMenuWindow_ov004_02156f6c(menu, 0x17);
    if (window) RedrawMenuWindow_ov023_021f809c(window, menu);
    void* itemInfoPanel = (void*)FindMenuItemInfoPanel_ov004_02157088(menu, 7);
    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x63);
    if (itemInfoPanel) SetItemInfoPanelItem_ov023_021dcae0((ItemInfoPanel_ov003_02178910*)itemInfoPanel, itemIds[cursorIndex + page * 8]);
    return 0;
}
extern "C" struct GameObject* GetPartyMemberBaseByIndex_0200ff1c(struct GameState*, int);
struct PartyMemberData_0207d300;
extern "C" int CountHeldItems_02083960(struct PartyMemberData_0207d300* memberData);
extern "C" short CountUsedEquipmentBagSlots_0207c638(void*, unsigned int);

// USA: func_ov004_0215aa10
extern "C" ARM int func_ov004_0215aa10(void* arg0) {
    GameState* var0 = GameState::GetInstance();
    int var1;
    if (IsDQVCSaleEquipmentBagShown_ov004_021571d8((int)arg0)) {
        int var2 = GetMenuGridCursorIndex_ov004_02156e2c(arg0, 0x65);
        if (var2 < 0) return 0;
        void* var3 = GetParty_02010828(var0);
        if (!var3) return 0;
        unsigned char var4 = *(data_ov004_021707e0 + var2 + 0x7c);
        var1 = CountUsedEquipmentBagSlots_0207c638((char*)var3 + 0x1d4, var4);
        *(int*)(data_ov004_021707e0 + 0x74) = var4;
    } else {
        int var5 = ((int)GetSelectedDQVCMemberIndex_ov004_02157128(arg0));
        if (var5 == -1) {
            void* var6 = GetParty_02010828(var0);
            if (!var6) return 0;
            var1 = CountUsedBagSlots_020a0b8c((struct ItemBag_020a0b8c*)var6);
        } else {
            GameObject* var7 = GetPartyMemberBaseByIndex_0200ff1c(var0, var5);
            if (!var7) return 0;
            int var8 = func_02053c6c((unsigned char*)var7);
            var1 = CountHeldItems_02083960((struct PartyMemberData_0207d300*)var8);
        }
    }
    if (var1 > 0) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x6a);
    }
    return 0;
}

struct Struct_ov004_0215aaf0 { char unknown_0_[0x5c]; short page_5c_; };

struct Struct_ov004_0215aaf0_2 { unsigned int unknown_0_0_ : 12; unsigned int sellability_1_4_ : 2; unsigned int unknown_1_6_ : 18; };
struct Struct_ov004_0215aaf0_3 { char unknown_0_[8]; Struct_ov004_0215aaf0_2 unknown_8_; };

extern "C" int GetItemBuyPrice_020de194(void* item);

// USA: SelectDQVCSaleItem_ov004_0215aaf0
extern "C" ARM int SelectDQVCSaleItem_ov004_0215aaf0(void* menu) {
    GameState* gameState = GameState::GetInstance();
    struct ItemTable_0201099c_10* itemTable = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    unsigned char* party = (unsigned char*)GetParty_02010828(gameState);
    if (!party) return 0;

    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x63);
    if (cursorIndex < 0) return 0;

    Struct_ov004_0215aaf0* grid = ((Struct_ov004_0215aaf0*)FindMenuGrid_ov004_02156ed0(menu, 0x63));
    int itemIndex = cursorIndex + grid->page_5c_ * 8;

    struct Struct_ov004_0215aaf0_3* item;

    if (IsDQVCSaleEquipmentBagShown_ov004_021571d8((int)menu)) {
        unsigned char* itemIds = (unsigned char*)GetEquipmentBagItemIds_0207c5f8(party + 0x1d4, *(unsigned int*)(data_ov004_021707e0 + 0x74));
        unsigned char* counts = (unsigned char*)GetEquipmentBagCounts_0207c60c(party + 0x1d4, *(unsigned int*)(data_ov004_021707e0 + 0x74));
        item = ((struct Struct_ov004_0215aaf0_3*)FindItemData_020dedd0(itemTable, ((short*)itemIds)[itemIndex]));
        if (item->unknown_8_.sellability_1_4_ == 0) {
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x3a1);
            return 0;
        }
        *(short*)(data_ov004_021707e0 + 0x6c) = ((short*)itemIds)[itemIndex];
        data_ov004_021707e0[0x6f] = *(signed char*)(counts + itemIndex);
    } else {
        int memberIndex = ((int)GetSelectedDQVCMemberIndex_ov004_02157128(menu));
        if (memberIndex == -1) {
            item = ((struct Struct_ov004_0215aaf0_3*)FindItemData_020dedd0(itemTable, *(short*)(party + itemIndex * 2 + 0xc)));
            if (item->unknown_8_.sellability_1_4_ == 0) {
                QueueMenuScriptEntry_ov011_021848a0(menu, 0x3a1);
                return 0;
            }
            *(short*)(data_ov004_021707e0 + 0x6c) = ((short*)(party + 0xc))[itemIndex];
            unsigned char* var10 = party + itemIndex + 0x100;
            data_ov004_021707e0[0x6f] = *(signed char*)(var10 + 0x3c);
        } else {
            GameObject* member = GetPartyMemberBaseByIndex_0200ff1c(gameState, memberIndex);
            if (!member) return 0;
            int memberData = func_02053c6c((unsigned char*)member);
            item = ((struct Struct_ov004_0215aaf0_3*)FindItemData_020dedd0(itemTable, ((short*)((char*)memberData + 0x400 + 0x54))[cursorIndex]));
            if (item->unknown_8_.sellability_1_4_ == 0) {
                QueueMenuScriptEntry_ov011_021848a0(menu, 0x3a1);
                return 0;
            }
            *(short*)(data_ov004_021707e0 + 0x6c) = ((short*)((char*)memberData + 0x400 + 0x54))[cursorIndex];
            data_ov004_021707e0[0x6f] = 1;
        }
        data_ov004_021707e0[0x70] = (unsigned char)memberIndex;
    }

    int buyPrice = GetItemBuyPrice_020de194(item);
    int saleUnitPrice = (int)((float)(unsigned int)buyPrice * 0.75f);
    *(int*)(data_ov004_021707e0 + 0x78) = saleUnitPrice;
    data_ov004_021707e0[0x6e] = 1;
    QueueMenuScriptEntry_ov011_021848a0(menu, 0x6c);
    return 0;
}
extern "C" void func_ov023_021fb27c(void* arg0, int arg1);

// USA: func_ov004_0215ad34
extern "C" ARM int func_ov004_0215ad34(void* arg0) {
    struct ItemData_0201099c_9* var0 = FindItemData_020dedd0(((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(arg0, 5)), *(short*)(((char*)data_ov004_021707e0) + 0x6c));
    int var1;
    int var2;
    if (var0 == NULL) return 0;
    var1 = *(int*)(((char*)data_ov004_021707e0) + 0x78);
    for (var2 = 0; var2 < 7; var2++) {
        signed char var3 = var1 % 10;
        *(signed char*)(((char*)data_ov004_021707e0) + var2 + 0x3f) = var3;
        var1 = var1 / 10;
        void* var4 = FindMenuSprite_ov004_02156fa0(arg0, var2 + 0x2d);
        if (var4 != NULL) {
            signed char var5 = *(signed char*)(((char*)data_ov004_021707e0) + var2 + 0x3f);
            func_ov023_021fb27c(var4, (unsigned short)(var5 + 0x1a));
        }
    }
    *(signed char*)(((char*)data_ov004_021707e0) + 0x3e) = 0;
    return 0;
}

extern "C" double _dflt(int);
extern "C" double func_020095a4(double, double);
extern "C" int _dfix(double);

// USA: func_ov004_0215adf8
extern "C" ARM int func_ov004_0215adf8(void* arg0) {
    int var0;
    *(int*)(((char*)data_ov004_021707e0) + 0x78) = 0;
    for (var0 = 0; var0 < 7; var0++) {
        double var1 = _dflt(var0);
        int var2 = _dfix(func_020095a4(10.0, var1));
        signed char var3 = *(signed char*)(((char*)data_ov004_021707e0) + var0 + 0x3f);
        int var4 = *(int*)(((char*)data_ov004_021707e0) + 0x78);
        var4 = var2 * var3 + var4;
        *(int*)(((char*)data_ov004_021707e0) + 0x78) = var4;
    }
    *(unsigned char*)(((char*)data_ov004_021707e0) + 0x6e) = 1;
    if (*(unsigned char*)(((char*)data_ov004_021707e0) + 0x6f) == 1) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x39c);
    } else {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x6d);
    }
    return 0;
}

// USA: func_ov004_0215aea8
extern "C" ARM int func_ov004_0215aea8(void* arg0) {
    char* var0 = ((char*)data_ov004_021707e0);
    signed char* var1 = (signed char*)(var0 + 0x3f);
    unsigned char var2 = *(unsigned char*)(var0 + 0x3e);
    signed char var3 = var1[var2];
    var3 = var3 + 1;
    var1[var2] = var3;
    var3 = var1[var2];
    if (var3 >= 10) {
        var3 = 0;
        var1[var2] = var3;
    }
    void* var4 = FindMenuSprite_ov004_02156fa0(arg0, *(unsigned char*)(((char*)data_ov004_021707e0) + 0x3e) + 0x2d);
    if (var4) {
        signed char var5 = var1[var2];
        func_ov023_021fb27c(var4, (unsigned short)(var5 + 0x1a));
    }
    return 0;
}

// USA: func_ov004_0215af14
extern "C" ARM int func_ov004_0215af14(void* arg0) {
    char* var0 = ((char*)data_ov004_021707e0);
    signed char* var1 = (signed char*)(var0 + 0x3f);
    unsigned char var2 = *(unsigned char*)(var0 + 0x3e);
    signed char var3 = var1[var2];
    var3 = var3 - 1;
    var1[var2] = var3;
    var3 = var1[var2];
    if (var3 < 0) {
        var3 = 9;
        var1[var2] = var3;
    }
    void* var4 = FindMenuSprite_ov004_02156fa0(arg0, *(unsigned char*)(((char*)data_ov004_021707e0) + 0x3e) + 0x2d);
    if (var4) {
        signed char var5 = var1[var2];
        func_ov023_021fb27c(var4, (unsigned short)(var5 + 0x1a));
    }
    return 0;
}

class Struct_ov004_0215af80 {
public:
    virtual void inline_ov004_0215af80(); virtual void inline_ov004_0215af80_2(); virtual void inline_ov004_0215af80_3(); virtual void inline_ov004_0215af80_4();
    virtual void inline_ov004_0215af80_5(); virtual void inline_ov004_0215af80_6(); virtual void inline_ov004_0215af80_7(); virtual void inline_ov004_0215af80_8();
    virtual void inline_ov004_0215af80_9(); virtual void inline_ov004_0215af80_10(); virtual void inline_ov004_0215af80_11(); virtual void inline_ov004_0215af80_12();
    virtual void inline_ov004_0215af80_13(); virtual void inline_ov004_0215af80_14(); virtual void inline_ov004_0215af80_15(); virtual void inline_ov004_0215af80_16();
    virtual void inline_ov004_0215af80_17(); virtual void inline_ov004_0215af80_18(); virtual void inline_ov004_0215af80_19(); virtual void inline_ov004_0215af80_20();
    virtual void inline_ov004_0215af80_21(); virtual void inline_ov004_0215af80_22(); virtual void inline_ov004_0215af80_23(); virtual void inline_ov004_0215af80_24();
    virtual void inline_ov004_0215af80_25(); virtual void inline_ov004_0215af80_26(); virtual void inline_ov004_0215af80_27(); virtual void inline_ov004_0215af80_28();
    virtual void inline_ov004_0215af80_29(); virtual void inline_ov004_0215af80_30(); virtual void inline_ov004_0215af80_31(); virtual void inline_ov004_0215af80_32();
    virtual void inline_ov004_0215af80_33(); virtual void inline_ov004_0215af80_34(); virtual void inline_ov004_0215af80_35(); virtual void inline_ov004_0215af80_36();
    virtual void inline_ov004_0215af80_37(); virtual void inline_ov004_0215af80_38(); virtual void inline_ov004_0215af80_39(); virtual void inline_ov004_0215af80_40();
    virtual void inline_ov004_0215af80_41(); virtual void inline_ov004_0215af80_42(); virtual void inline_ov004_0215af80_43(); virtual void inline_ov004_0215af80_44();
    virtual void inline_ov004_0215af80_45(); virtual void inline_ov004_0215af80_46(); virtual void inline_ov004_0215af80_47(); virtual void inline_ov004_0215af80_48();
    virtual void inline_ov004_0215af80_49(); virtual void inline_ov004_0215af80_50(); virtual void inline_ov004_0215af80_51(); virtual void inline_ov004_0215af80_52();
    virtual void inline_ov004_0215af80_53(); virtual void inline_ov004_0215af80_54(); virtual void inline_ov004_0215af80_55(); virtual void inline_ov004_0215af80_56();
    virtual void inline_ov004_0215af80_57(int arg0);
};

// USA: func_ov004_0215af80
extern "C" ARM int func_ov004_0215af80(void* arg0) {
    Struct_ov004_0215af80* var0 = (Struct_ov004_0215af80*)FindMenuNumber_ov004_02156f38(arg0, 0x25a);
    if (var0) {
        var0->inline_ov004_0215af80_57(data_ov004_021707e0[0x6e]);
    }
    Struct_ov004_0215af80* var1 = (Struct_ov004_0215af80*)FindMenuNumber_ov004_02156f38(arg0, 0x2bd);
    if (var1) {
        var1->inline_ov004_0215af80_57(*(int*)(data_ov004_021707e0 + 0x78));
    }
    return 0;
}

// USA: func_ov004_0215aff0
extern "C" ARM int func_ov004_0215aff0(void* arg0) {
    if (data_ov004_021707e0[0x6e] == 1) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x39c);
    } else {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x39b);
    }
    return 0;
}

typedef void (*Type_01ff8b48_13)(void*, int);
struct Struct_ov004_0215b02c { char unknown_0_[0xe0]; Type_01ff8b48_13 unknown_e0_; };
struct Struct_ov004_0215b02c_2 { Struct_ov004_0215b02c* unknown_0_; };

// USA: func_ov004_0215b02c
extern "C" ARM int func_ov004_0215b02c(void* arg0) {
    if (data_ov004_021707e0[0x6e] < data_ov004_021707e0[0x6f]) {
        data_ov004_021707e0[0x6e]++;
        Struct_ov004_0215b02c_2* var0 = ((Struct_ov004_0215b02c_2*)FindMenuNumber_ov004_02156f38(arg0, 0x25a));
        if (var0) {
            var0->unknown_0_->unknown_e0_(var0, data_ov004_021707e0[0x6e]);
        }
        int var1 = ((int)FindMenuWindow_ov004_02156f6c(arg0, 0x19));
        if (var1) {
            RedrawMenuWindow_ov023_021f809c((void*)var1, arg0);
        }
    }
    return 0;
}

class Struct_ov004_0215b0a8 {
public:
    virtual void inline_ov004_0215b0a8(); virtual void inline_ov004_0215b0a8_2(); virtual void inline_ov004_0215b0a8_3(); virtual void inline_ov004_0215b0a8_4();
    virtual void inline_ov004_0215b0a8_5(); virtual void inline_ov004_0215b0a8_6(); virtual void inline_ov004_0215b0a8_7(); virtual void inline_ov004_0215b0a8_8();
    virtual void inline_ov004_0215b0a8_9(); virtual void inline_ov004_0215b0a8_10(); virtual void inline_ov004_0215b0a8_11(); virtual void inline_ov004_0215b0a8_12();
    virtual void inline_ov004_0215b0a8_13(); virtual void inline_ov004_0215b0a8_14(); virtual void inline_ov004_0215b0a8_15(); virtual void inline_ov004_0215b0a8_16();
    virtual void inline_ov004_0215b0a8_17(); virtual void inline_ov004_0215b0a8_18(); virtual void inline_ov004_0215b0a8_19(); virtual void inline_ov004_0215b0a8_20();
    virtual void inline_ov004_0215b0a8_21(); virtual void inline_ov004_0215b0a8_22(); virtual void inline_ov004_0215b0a8_23(); virtual void inline_ov004_0215b0a8_24();
    virtual void inline_ov004_0215b0a8_25(); virtual void inline_ov004_0215b0a8_26(); virtual void inline_ov004_0215b0a8_27(); virtual void inline_ov004_0215b0a8_28();
    virtual void inline_ov004_0215b0a8_29(); virtual void inline_ov004_0215b0a8_30(); virtual void inline_ov004_0215b0a8_31(); virtual void inline_ov004_0215b0a8_32();
    virtual void inline_ov004_0215b0a8_33(); virtual void inline_ov004_0215b0a8_34(); virtual void inline_ov004_0215b0a8_35(); virtual void inline_ov004_0215b0a8_36();
    virtual void inline_ov004_0215b0a8_37(); virtual void inline_ov004_0215b0a8_38(); virtual void inline_ov004_0215b0a8_39(); virtual void inline_ov004_0215b0a8_40();
    virtual void inline_ov004_0215b0a8_41(); virtual void inline_ov004_0215b0a8_42(); virtual void inline_ov004_0215b0a8_43(); virtual void inline_ov004_0215b0a8_44();
    virtual void inline_ov004_0215b0a8_45(); virtual void inline_ov004_0215b0a8_46(); virtual void inline_ov004_0215b0a8_47(); virtual void inline_ov004_0215b0a8_48();
    virtual void inline_ov004_0215b0a8_49(); virtual void inline_ov004_0215b0a8_50(); virtual void inline_ov004_0215b0a8_51(); virtual void inline_ov004_0215b0a8_52();
    virtual void inline_ov004_0215b0a8_53(); virtual void inline_ov004_0215b0a8_54(); virtual void inline_ov004_0215b0a8_55(); virtual void inline_ov004_0215b0a8_56();
    virtual void inline_ov004_0215b0a8_57(int arg0);
};

// USA: func_ov004_0215b0a8
extern "C" ARM int func_ov004_0215b0a8(void* arg0) {
    unsigned char var0 = data_ov004_021707e0[0x6e];
    if (var0 <= 1) {
        goto end;
    }
    data_ov004_021707e0[0x6e] = var0 - 1;
    {
        Struct_ov004_0215b0a8* var1 = (Struct_ov004_0215b0a8*)FindMenuNumber_ov004_02156f38(arg0, 0x25a);
        if (var1) {
            var1->inline_ov004_0215b0a8_57(data_ov004_021707e0[0x6e]);
        }
    }
    {
        void* var2 = FindMenuWindow_ov004_02156f6c(arg0, 0x19);
        if (var2) {
            RedrawMenuWindow_ov023_021f809c(var2, arg0);
        }
    }
end:
    return 0;
}


struct Struct_ov004_0215b120 {
    unsigned char unknown_0_[0x18];
    short unknown_18_;
    unsigned char unknown_1a_[6];
};

struct Struct_01ff8b48_19 {
    void* unknown_0_;
    void* unknown_4_;
    unsigned int unknown_8_;
    unsigned short unknown_c_;
    unsigned short unknown_e_;
};
struct Struct_ov004_0215b120_2 {
    unsigned int unknown_0_0_ : 12;
    unsigned int unknown_1_4_ : 20;
    Struct_01ff8b48_19* unknown_4_;
};
struct Struct_ov004_0215b120_3 {
    unsigned char unknown_0_[0x6c];
    short unknown_6c_;
    unsigned char unknown_6e_;
    unsigned char unknown_6f_;
    unsigned char unknown_70_[8];
    int unknown_78_;
    unsigned char unknown_7c_[0x10];
    Struct_ov004_0215b120_2 unknown_8c_;
};

// USA: func_ov004_0215b120
extern "C" ARM int func_ov004_0215b120(void* arg0) {
    void* var0 = (void*)GetMessageWindow_020421a0();
    ClearMessageParams_02046380(var0);

    struct ItemTable_0201099c_10* var1 = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(arg0, 5));
    struct Struct_ov004_0215b120* var2 = ((struct Struct_ov004_0215b120*)FindItemData_020dedd0(var1, ((Struct_ov004_0215b120_3*)data_ov004_021707e0)->unknown_6c_));

    Struct_ov004_0215b120_3* var3 = ((Struct_ov004_0215b120_3*)data_ov004_021707e0);
    unsigned char var4 = var3->unknown_6e_;
    Struct_ov004_0215b120_2* var5 = &var3->unknown_8c_;

    if (var4 == 1) {
        void* var7 = FindNounInTable_020e5294(var5, var2->unknown_18_);
        *(void**)((char*)var0 + 0x18) = var7;
        SetMessageNumber_020465c0((struct MessageWindow_020465c0*)var0, 0, ((Struct_ov004_0215b120_3*)data_ov004_021707e0)->unknown_78_);
    } else {
        void* var9 = FindNounInTable_020e5294(var5, var2->unknown_18_);
        *(void**)((char*)var0 + 0x18) = var9;
        SetMessageNumber_020465c0((struct MessageWindow_020465c0*)var0, 0, ((Struct_ov004_0215b120_3*)data_ov004_021707e0)->unknown_78_);
        SetMessageNumber_020465c0((struct MessageWindow_020465c0*)var0, 1, ((Struct_ov004_0215b120_3*)data_ov004_021707e0)->unknown_6e_);
    }
    return 0;
}
struct ItemBag_02061c04_23;
extern "C" int RemoveItemFromBag_020a0a08(struct ItemBag_02061c04_23* bag, int itemId, int count);
struct Struct_020838c4;
extern "C" int RemoveHeldItem_020838c4(struct Struct_020838c4* memberData, int itemId);

struct Struct_ov004_0215b1d4 { unsigned short unknown_0_0_ : 13; unsigned short unknown_1_5_ : 3; };

// USA: func_ov004_0215b1d4
extern "C" ARM int func_ov004_0215b1d4(void* arg0) {
    GameState* var0 = GameState::GetInstance();
    char* var1 = (char*)var0 + 0x26c + 0x5c00;

    *(short*)(var1 + 0xf8) = *(short*)(data_ov004_021707e0 + 0x6c);
    *(short*)(var1 + 0xfa) = *(unsigned char*)(data_ov004_021707e0 + 0x6e);
    *(short*)(var1 + 0xfc) = *(int*)(data_ov004_021707e0 + 0x78);

    int var2 = *(int*)(data_ov004_021707e0 + 0x74);
    if (var2 >= 0) {
        void* var3 = GetParty_02010828(var0);
        if (!var3) return 0;
        short var4 = *(short*)(data_ov004_021707e0 + 0x6c);
        signed char var5 = *(signed char*)(data_ov004_021707e0 + 0x6e);
        int var6 = *(int*)(data_ov004_021707e0 + 0x74);
        RemoveEquipmentFromBag_0207c484((struct EquipmentBag_0207c484*)((char*)var3 + 0x1d4), var4, var5, var6);
    } else if (*(signed char*)(data_ov004_021707e0 + 0x70) == -1) {
        void* var7 = GetParty_02010828(var0);
        if (!var7) return 0;
        short var8 = *(short*)(data_ov004_021707e0 + 0x6c);
        signed char var9 = *(signed char*)(data_ov004_021707e0 + 0x6e);
        RemoveItemFromBag_020a0a08((struct ItemBag_02061c04_23*)var7, var8, var9);
    } else {
        int var10 = *(signed char*)(data_ov004_021707e0 + 0x70);
        GameObject* var11 = GetPartyMemberBaseByIndex_0200ff1c(var0, var10);
        if (!var11) return 0;
        int var12 = func_02053c6c((unsigned char*)var11);
        short var13 = *(short*)(data_ov004_021707e0 + 0x6c);
        RemoveHeldItem_020838c4((struct Struct_020838c4*)var12, var13);
    }

    ClearSelectedDQVCSaleItem_ov004_0215a2f8(data_ov004_021707e0);

    Struct_ov004_0215b1d4* var14 = (Struct_ov004_0215b1d4*)(var1 + 0x10c);
    var14->unknown_0_0_ |= 0x10;

    unsigned char var15 = *(data_ov004_021707e0 + 0x6e);
    if (var15 > 1) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x2423);
    } else {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x39d);
    }
    return 0;
}

// USA: func_ov004_0215b330
extern "C" ARM void* func_ov004_0215b330(void* arg0) {
    ClearSelectedDQVCSaleItem_ov004_0215a2f8(data_ov004_021707e0);
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x39e);
    return 0;
}

struct Struct_ov004_0215b360 {
    virtual void inline_ov004_0215b360();
    virtual void inline_ov004_0215b360_2();
    virtual void inline_ov004_0215b360_3();
    virtual void inline_ov004_0215b360_4();
    virtual void inline_ov004_0215b360_5();
    virtual void inline_ov004_0215b360_6();
    virtual void inline_ov004_0215b360_7();
    virtual void inline_ov004_0215b360_8();
    virtual void inline_ov004_0215b360_9();
    virtual void inline_ov004_0215b360_10();
    virtual void inline_ov004_0215b360_11();
    virtual void inline_ov004_0215b360_12();
    virtual void inline_ov004_0215b360_13();
    virtual void inline_ov004_0215b360_14();
    virtual void inline_ov004_0215b360_15();
    virtual void inline_ov004_0215b360_16();
    virtual void inline_ov004_0215b360_17();
    virtual void inline_ov004_0215b360_18();
    virtual void inline_ov004_0215b360_19();
    virtual void inline_ov004_0215b360_20();
    virtual void inline_ov004_0215b360_21();
    virtual void inline_ov004_0215b360_22();
    virtual void inline_ov004_0215b360_23();
    virtual void inline_ov004_0215b360_24();
    virtual void inline_ov004_0215b360_25();
    virtual void inline_ov004_0215b360_26();
    virtual void inline_ov004_0215b360_27();
    virtual void inline_ov004_0215b360_28();
    virtual void inline_ov004_0215b360_29();
    virtual void inline_ov004_0215b360_30();
    virtual void inline_ov004_0215b360_31();
    virtual void inline_ov004_0215b360_32();
    virtual void inline_ov004_0215b360_33();
    virtual void inline_ov004_0215b360_34();
    virtual void inline_ov004_0215b360_35();
    virtual void inline_ov004_0215b360_36();
    virtual void inline_ov004_0215b360_37();
    virtual void inline_ov004_0215b360_38();
    virtual void inline_ov004_0215b360_39();
    virtual void inline_ov004_0215b360_40();
    virtual void inline_ov004_0215b360_41();
    virtual void inline_ov004_0215b360_42();
    virtual void inline_ov004_0215b360_43();
    virtual void inline_ov004_0215b360_44();
    virtual void inline_ov004_0215b360_45();
    virtual void inline_ov004_0215b360_46();
    virtual void inline_ov004_0215b360_47();
    virtual void inline_ov004_0215b360_48();
    virtual void inline_ov004_0215b360_49();
    virtual void inline_ov004_0215b360_50();
    virtual void inline_ov004_0215b360_51();
    virtual void inline_ov004_0215b360_52();
    virtual void inline_ov004_0215b360_53();
    virtual void inline_ov004_0215b360_54();
    virtual void inline_ov004_0215b360_55();
    virtual void inline_ov004_0215b360_56();
    virtual void inline_ov004_0215b360_57(int);
    char unknown_4_[8];
    unsigned char flags_c_;
    char unknown_d_[0x20 - 0xd];
    void* pText_20_;
};
struct Struct_ov004_0215b360_2 {
    char unknown_0_[0x5c];
    short page_5c_, pageCount_5e_;
};
struct Struct_ov004_0215b360_3 {
    char unknown_0_[0x7c];
    unsigned char equipmentCategories_7c_[8];
};
struct Struct_ov004_0215b360_4 {
    char unknown_0_[0x1d4];
    unsigned char equipmentBag_1d4_[1];
};
struct Struct_ov004_0215b360_5 {
    unsigned int unknown_0_;
    void* pName_4_;
};
extern "C" int GetMenuGridCursorIndex_ov004_02156e2c(void*, int);
extern "C" void func_ov023_021f65d4(void*, int, int);
typedef void* (*Type_ov004_0215b360)(void*, int);

// USA: ShowDQVCSaleEquipmentCategory_ov004_0215b360
extern "C" ARM int ShowDQVCSaleEquipmentCategory_ov004_0215b360(void* menu) {
    short* itemIds = NULL;
    signed char* counts = NULL;
    int usedSlotCount = 0;
    ItemTable_0201099c_10* itemTable = ((ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    StringList_02072a68_2* stringList = ((StringList_02072a68_2*)FindMenuStringList_ov004_02157018(menu, 3));
    int categoryIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x65);
    if (categoryIndex < 0) return 0;
    Struct_ov004_0215b360_4* party = (Struct_ov004_0215b360_4*)GetParty_02010828(GameState::GetInstance());
    if (!party) return 0;
    for (int i = 0; i < 8; i++) {
        if (i == categoryIndex) {
            Struct_ov004_0215b360* headingLabel = ((Struct_ov004_0215b360*)FindMenuTextLabel_ov004_02156f04(menu, 0x454));
            if (headingLabel) headingLabel->pText_20_ = FindStringInList_02072a68(stringList, (short)(i + 0x1b));
            func_ov023_021f6600(menu, i + 0x38c, 8);
            itemIds = ((short*)GetEquipmentBagItemIds_0207c5f8(party->equipmentBag_1d4_, ((Struct_ov004_0215b360_3*)data_ov004_021707e0)->equipmentCategories_7c_[categoryIndex]));
            counts = ((signed char*)GetEquipmentBagCounts_0207c60c(party->equipmentBag_1d4_, ((Struct_ov004_0215b360_3*)data_ov004_021707e0)->equipmentCategories_7c_[categoryIndex]));
            usedSlotCount = ((int)CountUsedEquipmentBagSlots_0207c638(party->equipmentBag_1d4_, ((Struct_ov004_0215b360_3*)data_ov004_021707e0)->equipmentCategories_7c_[categoryIndex]));
        } else {
            func_ov023_021f65d4(menu, i + 0x38c, 8);
        }
    }
    Struct_ov004_0215b360_2* grid = ((Struct_ov004_0215b360_2*)FindMenuGrid_ov004_02156ed0(menu, 0x63));
    if (!grid) return 0;
    short pageCount = (usedSlotCount - 1) / 8 + 1;
    if (pageCount < 1) pageCount = 1;
    grid->page_5c_ = 0;
    grid->pageCount_5e_ = pageCount;
    ((Struct_ov004_0215b360*)FindMenuNumber_ov004_02156f38(menu, 0x456))->inline_ov004_0215b360_57(1);
    ((Struct_ov004_0215b360*)FindMenuNumber_ov004_02156f38(menu, 0x457))->inline_ov004_0215b360_57(pageCount);
    for (int i = 0; i < 8; i++)
        ((Struct_ov004_0215b360*)FindMenuNumber_ov004_02156f38(menu, i + 0x461))->inline_ov004_0215b360_57(counts[i]);
    for (int i = 0; i < 8; i++) {
        Struct_ov004_0215b360_5* item = ((Struct_ov004_0215b360_5*)FindItemData_020dedd0(itemTable, itemIds[i]));
        Struct_ov004_0215b360* nameLabel = ((Struct_ov004_0215b360*)FindMenuTextLabel_ov004_02156f04(menu, i + 0x44c));
        if (!item) {
            nameLabel->flags_c_ |= 8;
            func_ov023_021f65d4(menu, i + 0x459, 8);
            func_ov023_021f65d4(menu, i + 0x461, 8);
            SetMenuGridCell_ov023_021f9b30((MenuGrid_ov004_02153e20*)grid, 0, (unsigned short)i, 0);
        } else {
            void* itemName = item->pName_4_ ? item->pName_4_ : NULL;
            if (nameLabel) {
                nameLabel->flags_c_ &= ~8;
                nameLabel->pText_20_ = itemName;
                func_ov023_021f6600(menu, i + 0x459, 8);
                func_ov023_021f6600(menu, i + 0x461, 8);
                SetMenuGridCell_ov023_021f9b30((MenuGrid_ov004_02153e20*)grid, (unsigned short)(i + 0x44c), (unsigned short)i, 0);
            }
        }
    }
    void* window = FindMenuWindow_ov004_02156f6c(menu, 0x17);
    if (window) RedrawMenuWindow_ov023_021f809c(window, menu);
    void* itemInfoPanel = ((Type_ov004_0215b360)FindMenuItemInfoPanel_ov004_02157088)(menu, 7);
    if (itemInfoPanel) SetItemInfoPanelItem_ov023_021dcae0((ItemInfoPanel_ov003_02178910*)itemInfoPanel, -1);
    return 0;
}
extern "C" int func_0207c51c(unsigned char* arg0, int arg1);

// USA: func_ov004_0215b694
extern "C" ARM int func_ov004_0215b694(void* arg0) {
    void* var0 = GetParty_02010828(GameState::GetInstance());
    if (!var0) {
        return 0;
    }
    for (int var1 = 0; var1 < 8; var1++) {
        int var2 = *(data_ov004_021707e0 + var1 + 0x7c);
        func_0207c51c((unsigned char*)var0 + 0x1d4, var2);
    }
    ClearSelectedDQVCSaleItem_ov004_0215a2f8(data_ov004_021707e0);
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3a0);
    func_ov023_021f65d4(arg0, 2, 8);
    return 0;
}

// USA: func_ov004_0215b710
extern "C" ARM int func_ov004_0215b710(void* arg0) {
    int var0 = GetMenuGridCursorIndex_ov004_02156e2c(arg0, 0x65);
    if (var0 >= 0) {
        func_ov023_021f6600(arg0, var0 + 0x38c, 8);
    }
    return 0;
}
extern "C" void AddItem_0207d300(void* itemContext, int itemId, int count, int isAliveRequired);
extern "C" void func_ov004_0215b7c8(struct Struct_ov004_0215b740*);

// USA: func_ov004_0215b740
extern "C" ARM int func_ov004_0215b740(void* arg0) {
    enum { Enum_ov004_0215b740_620 = 0x26c };
    char* var0 = (char*)GameState::GetInstance() + Enum_ov004_0215b740_620 + 0x5c00;
    void* var1 = ((void*)FindMenuItemTable_ov004_02156fd4(arg0, 5));
    char var2[0x38];
    ((SafeAllocator*)var2)->ResetAllocatorPointer();
    InitItemTable_020de824(var2 + 0x14);
    ResetItemContext_0207cbe8(var2);
    ResetItemContext_0207cbe8(var2);
    *(void**)(var2 + 0x2c) = var1;
    short var3 = *(short*)(var0 + 0xf8);
    signed char var4 = *(unsigned short*)(var0 + 0xfa);
    AddItem_0207d300(var2, var3, var4, 0);
    func_ov004_0215b7c8((Struct_ov004_0215b740*)(var0 + 0xf8));
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3a4);
    return 0;
}

struct Struct_ov004_0215b740 { short unknown_0_, unknown_2_, unknown_4_; };

// USA: func_ov004_0215b7c8
extern "C" ARM void func_ov004_0215b7c8(Struct_ov004_0215b740* arg0) {
    arg0->unknown_0_ = -1;
    arg0->unknown_2_ = 0;
    arg0->unknown_4_ = 0;
}

// USA: func_ov004_0215b7e0
extern "C" ARM int func_ov004_0215b7e0(void* arg0) {
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3a5);
    return 0;
}

enum { Enum_ov004_0215b7f8_620 = 0x26c, Enum_ov004_0215b7f8_2456 = 0x998 };

struct Struct_ov004_0215b7f8 {
    char unknown_0_[0x18];
    Struct_ov004_021589e8 openDateTime_18_;
    char unknown_1c_[0x14];
    unsigned char isFontReloadNeeded_30_;
    char unknown_31_[9];
    short memberCount_3a_;
};

struct Struct_ov004_0215b7f8_2 {
    Struct_ov004_021589e8 endDateTime_0_;
    char unknown_4_[0xc];
    int fontDataSize_10_;
    char messageText_14_[0x200];
    char fontData_214_[0x200];
};
struct Struct_ov004_0215b7f8_3 { char unknown_0_[0x100]; Struct_ov004_0215b7f8_2 news_100_; };
struct Struct_ov004_0215b7f8_4 { char unknown_0_[Enum_ov004_0215b7f8_620 + 0x5d00]; Struct_ov004_0215b7f8_2 news_5f6c_; };

struct Struct_ov004_0215b7f8_5 {
    char unknown_0_[Enum_ov004_0215b7f8_2456];
    int isOpen_998_;
    int textSoundType_99c_;
};
extern "C" int IsNotLocalWirelessGuest_0202c508(struct LocalWireless_0202c508*);
extern "C" void StartMessage_0204500c(void*, const char*, int, int);

static inline void inline_ov004_0215b7f8(char* arg0, const char* arg1) {
    int var0 = strlen(arg1);
    const char* var1 = "<PAD_WAIT><ADD>";
    memcpy(arg0, arg1, var0);
    strcpy(arg0 + var0, var1);
}


// USA: StartDQVCNewsMessage_ov004_0215b7f8
extern "C" ARM int StartDQVCNewsMessage_ov004_0215b7f8(void* menu) {
    if (!((struct StringList_02072a68_2*)FindMenuStringList_ov004_02157018(menu, 4))) return 0;
    GameState* gameState = GameState::GetInstance();
    Struct_ov004_0215b7f8_3* dqvcBlock = (Struct_ov004_0215b7f8_3*)((char*)gameState + Enum_ov004_0215b7f8_620 + 0x5c00);
    if (IsNotLocalWirelessGuest_0202c508((LocalWireless_0202c508*)(func_0202ae18())) && func_ov017_021b213c(dqvcBlock->news_100_.endDateTime_0_, ((Struct_ov004_0215b7f8*)data_ov004_021707e0)->openDateTime_18_)) {
        char fontData[0x200];
        char messageText[0x220];
        int fontDataSize = ((Struct_ov004_0215b7f8_4*)gameState)->news_5f6c_.fontDataSize_10_;
        memcpy(fontData, ((Struct_ov004_0215b7f8_4*)gameState)->news_5f6c_.fontData_214_, fontDataSize);
        func_02094b54(GetFontLoader_02094a00(), 5001, fontData, fontDataSize);
        inline_ov004_0215b7f8(messageText, ((Struct_ov004_0215b7f8_4*)gameState)->news_5f6c_.messageText_14_);
        Struct_ov004_0215b7f8_5* messageWindow = ((Struct_ov004_0215b7f8_5*)GetMessageWindow_020421a0());
        StartMessage_0204500c(messageWindow, messageText, 0, 0xe3);
        messageWindow->isOpen_998_ = 1;
        messageWindow->textSoundType_99c_ = 2;
        ((Struct_ov004_0215b7f8*)data_ov004_021707e0)->isFontReloadNeeded_30_ = 1;
    }
    short memberCount = ((Struct_ov004_0215b7f8*)data_ov004_021707e0)->memberCount_3a_;
    int i;
    for (i = 0; i < memberCount; i++) {
    }
    QueueMenuScriptEntry_ov011_021848a0(menu, memberCount + 0x2486);
    return 0;
}

enum{Enum_ov004_0215b934_620=0x26c};

struct Struct_ov004_0215b934 {
    char unknown_0_[0x14];
    unsigned char isUpdateSuccessful_14_;
    char unknown_15_[0x77];
    unsigned char itemNames_8c_[1];
};

struct Struct_ov004_0215b934_2 {
    short saleItemId_0_;
    unsigned short saleCount_2_;
    unsigned short saleUnitPrice_4_;
    char unknown_6_[0xe];
    unsigned short dqvcFlags_14_0_ : 13;
};

struct Struct_ov004_0215b934_3 {
    char unknown_0_[0xf8];
    Struct_ov004_0215b934_2 sale_f8_;
};

struct Struct_ov004_0215b934_4 {
    char unknown_0_[0xf6c];
    unsigned int gold_f6c_;
};

struct Struct_ov004_0215b934_5 {
    char unknown_0_[0x18];
    short itemId_18_;
};

struct Struct_ov004_0215b934_6 {
    char unknown_0_[0x18];
    int itemNoun_18_;
};
struct Struct_02046574_2;
extern "C" void* FindNounInTable_020e5294(void*, int);

extern "C" void SetMessageString_02046574(struct Struct_02046574_2* window, int index, char* text);

// USA: SettleDQVCItemSale_ov004_0215b934
extern "C" ARM int SettleDQVCItemSale_ov004_0215b934(void* menu) {
    if (((Struct_ov004_0215b934*)data_ov004_021707e0)->isUpdateSuccessful_14_) {
        GameState* gameState = GameState::GetInstance();
        Struct_ov004_0215b934_4* party = (Struct_ov004_0215b934_4*)GetParty_02010828(gameState);
        Struct_ov004_0215b934_5* item;
        Struct_ov004_0215b934_6* messageWindow;
        unsigned int saleProceeds;
        Struct_ov004_0215b934_3* dqvcBlock = (Struct_ov004_0215b934_3*)((char*)gameState + Enum_ov004_0215b934_620 + 0x5c00);
        if (dqvcBlock->sale_f8_.saleItemId_0_ <= 0 || dqvcBlock->sale_f8_.saleCount_2_ == 0) {
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x387);
            return 0;
        }
        struct ItemTable_0201099c_10* itemTable = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(menu, 5));
        item = ((Struct_ov004_0215b934_5*)FindItemData_020dedd0(itemTable, dqvcBlock->sale_f8_.saleItemId_0_));
        if (!item) return 0;
        messageWindow = ((Struct_ov004_0215b934_6*)GetMessageWindow_020421a0());
        ClearMessageParams_02046380(messageWindow);
        unsigned int dqvcFlags = dqvcBlock->sale_f8_.dqvcFlags_14_0_;
        if (dqvcFlags & 1) {
            saleProceeds = dqvcBlock->sale_f8_.saleCount_2_ * dqvcBlock->sale_f8_.saleUnitPrice_4_;
            if (9999999 - party->gold_f6c_ < saleProceeds) {
                saleProceeds = 9999999 - party->gold_f6c_;
            }
            party->gold_f6c_ += saleProceeds;
            struct StringList_02072a68_2* stringList = ((struct StringList_02072a68_2*)FindMenuStringList_ov004_02157018(menu, 9));
            messageWindow->itemNoun_18_ = ((int)FindNounInTable_020e5294(((Struct_ov004_0215b934*)data_ov004_021707e0)->itemNames_8c_, item->itemId_18_));
            SetMessageString_02046574((struct Struct_02046574_2*)messageWindow, 2, ((char*)FindStringInList_02072a68(stringList, (short)(rand() % 0x3a))));
            SetMessageString_02046574((struct Struct_02046574_2*)messageWindow, 3, ((char*)FindStringInList_02072a68(stringList, (short)(rand() % 6 + 1000))));
            SetMessageNumber_020465c0((struct MessageWindow_020465c0*)messageWindow, 0, saleProceeds);
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x3a8);
        } else if (dqvcFlags & 2) {
            char itemContext[0x38];
            ((SafeAllocator*)itemContext)->ResetAllocatorPointer();
            InitItemTable_020de824(itemContext + 0x14);
            ResetItemContext_0207cbe8(itemContext);
            ResetItemContext_0207cbe8(itemContext);
            AddItem_0207d300(itemContext, dqvcBlock->sale_f8_.saleItemId_0_, (signed char)dqvcBlock->sale_f8_.saleCount_2_, 0);
            messageWindow->itemNoun_18_ = ((int)FindNounInTable_020e5294(((Struct_ov004_0215b934*)data_ov004_021707e0)->itemNames_8c_, item->itemId_18_));
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x3a9);
        } else {
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x387);
        }
        func_ov004_0215b7c8((Struct_ov004_0215b740*)(&dqvcBlock->sale_f8_));
    } else {
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x387);
    }
    return 0;
}
extern "C" void StartMessage_0204500c(void*, const char*, int, int);

enum { Enum_ov004_0215bb54_15176 = 0x3b48, Enum_ov004_0215bb54_2456 = 0x998 };

// USA: func_ov004_0215bb54
extern "C" ARM int func_ov004_0215bb54(void* arg0) {
    void* var0 = *(void**)((unsigned char*)GetGameResources() + Enum_ov004_0215bb54_15176);
    unsigned char var1 = data_ov004_021707e0[0x13];
    if (var1 == 0) {
        void* var2 = func_ov011_021845f8((unsigned char*)arg0, (int)1);
        if (var2 == 0) {
            ClearSelectedDQVCSaleItem_ov004_0215a2f8(data_ov004_021707e0);
            QueueMenuScriptEntry_ov011_021848a0(arg0, 0x39e);
            data_ov004_021707e0[0x13] = 0;
            return 0;
        }
        ResetWirelessTask_ov017_021b1d44((unsigned char*)var0, 4, 1);
        *(void**)((char*)var0 + 8) = (char*)var2 + 4;
        int var3 = GetMenuDownloadBufferSize_ov011_02184548((struct Struct_ov004_0215883c_2*)arg0);
        int var4 = GetMenuDownloadBuffer_ov011_02184540((struct Struct_ov004_0215883c*)arg0);
        *(int*)((char*)var0 + 0x34) = var4;
        *(int*)((char*)var0 + 0x38) = var3;
        data_ov004_021707e0[0x13]++;
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3aa);
        void* var5 = (void*)FindMenuStringList_ov004_02157018(arg0, 4);
        int var6 = GetMessageWindow_020421a0();
        void* var7 = FindStringInList_02072a68((struct StringList_02072a68_2*)var5, 0x13);
        StartMessage_0204500c((void*)var6, (const char*)var7, 0, 0xe3);
        *(int*)((char*)var6 + Enum_ov004_0215bb54_2456) = 1;
    } else if (var1 == 1) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3ab);
        data_ov004_021707e0[0x13]++;
        return 0;
    }
    return 1;
}

enum { Enum_ov004_0215bc9c_92 = 0x5c, Enum_ov004_0215bc9c_2400 = 0x960, Enum_ov004_0215bc9c_2456 = 0x998 };

extern "C" ARM void func_ov004_0215781c(void* arg0);
extern "C" ARM int func_ov017_021b1fd4(void* arg0);
extern "C" void func_ov004_021571f4(void* arg0, int arg1);
extern "C" ARM void func_ov004_02157874(void* arg0);
extern "C" int func_ov017_021b1ffc(Struct_ov004_021583a8_2* arg0);
extern "C" void StartMessage_0204500c(void*, const char*, int, int);

// USA: UpdateDQVCSaleConnection_ov004_0215bc9c
extern "C" ARM int UpdateDQVCSaleConnection_ov004_0215bc9c(void* menu) {
    int messageWindow;
    GameResources* gameResources = GetGameResources();
    void* taskQueue = gameResources->unknown_ptr_array_36fc[0];
    void* wirelessTask = gameResources->unknown_ptr_array_3afc[19];
    void* stringList = (void*)FindMenuStringList_ov004_02157018(menu, 4);
    messageWindow = GetMessageWindow_020421a0();
    unsigned char connectionStep = data_ov004_021707e0[0x13];

    if (connectionStep == 2) {
        func_ov004_0215781c(menu);
        UpdateWirelessTask_ov017_021b1e24(wirelessTask, (int)taskQueue);
        int connectionProgress = func_ov017_021b1fd4(wirelessTask) >> 12;
        func_ov004_021571f4(menu, connectionProgress);
        func_ov017_021b2024((Struct_ov004_021583a8_4*)wirelessTask);
        func_ov017_021b2038((Struct_ov004_021583a8_5*)wirelessTask);
        if (*(int*)(gameResources->unknown_4490_ + 4) == 0) {
            data_ov004_021707e0[0x13]++;
        }
        goto returnOne;
    } else if (connectionStep == 3) {
        func_ov004_02157874(menu);
        char* messageText = *(char**)((char*)messageWindow + Enum_ov004_0215bc9c_92);
        memset(messageText, 0, Enum_ov004_0215bc9c_2400);

        if (func_ov017_021b1fe8((Struct_ov004_021583a8*)wirelessTask) & 4) {
            data_ov004_021707e0[0x15] = 1;
            const char* successText = (const char*)FindStringInList_02072a68((struct StringList_02072a68_2*)stringList, 0x26);
            memcpy(messageText, successText, strlen(successText));
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x3af);
        } else {
            data_ov004_021707e0[0x15] = 0;
            const char* reasonText = (const char*)FindStringInList_02072a68((struct StringList_02072a68_2*)stringList, 0x15);
            int reasonLength = strlen(reasonText);
            memcpy(messageText, reasonText, reasonLength);

            int errorCode = func_ov017_021b1ffc((Struct_ov004_021583a8_2*)wirelessTask);
            int errorKind = func_ov017_021b2010((Struct_ov004_021583a8_3*)wirelessTask);
            func_ov004_02157374(menu, errorCode, errorKind, messageText + reasonLength, 0);
            strlen(messageText + reasonLength);
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x242d);
        }

        *((unsigned char*)wirelessTask + 1) = 1;
        data_ov004_021707e0[0x13] = 0;
        unsigned char* screen = data_ov004_021707e0;
        memset(screen + 0x1c, 0, 0xc);
        *(int*)(screen + 0x28) = 0;
        StartMessage_0204500c((void*)messageWindow, *(char**)((char*)messageWindow + Enum_ov004_0215bc9c_92), 0, 0xe3);
        *(int*)((char*)messageWindow + Enum_ov004_0215bc9c_2456) = 1;
        return 0;
    }

returnOne:
    return 1;
}

struct Struct_ov004_0215be9c { char unknown_0_[0x5c]; short unknown_5c_; short unknown_5e_; };
extern "C" int IsDQVCSaleEquipmentBagShown_ov004_021571d8(int menu);
extern "C" int GetMenuGridCursorIndex_ov004_02156e2c(void* menu, int id);

// USA: func_ov004_0215be9c
extern "C" ARM int func_ov004_0215be9c(int arg0) {
    GameState* var0 = GameState::GetInstance();
    unsigned char* var1 = (unsigned char*)GetParty_02010828(var0);
    if (var1 == 0) {
        return 0;
    }
    Struct_ov004_0215be9c* var2 = ((Struct_ov004_0215be9c*)FindMenuGrid_ov004_02156ed0((void*)arg0, 0x63));
    int var3 = var2->unknown_5c_ << 3;
    unsigned char* var4;
    if (IsDQVCSaleEquipmentBagShown_ov004_021571d8(arg0)) {
        int var5 = GetMenuGridCursorIndex_ov004_02156e2c((void*)arg0, 0x65);
        if (var5 < 0) {
            return 0;
        }
        var4 = (unsigned char*)GetEquipmentBagItemIds_0207c5f8(var1 + 0x1d4, *(data_ov004_021707e0 + var5 + 0x7c));
    } else {
        signed char var6 = GetSelectedDQVCMemberIndex_ov004_02157128((void*)arg0);
        if (var6 >= 0) {
            void* var7 = GetPartyMemberBaseByIndex_0200ff1c(var0, var6);
            if (var7 == 0) {
                return 0;
            }
            unsigned char* var8 = (unsigned char*)((void*)func_02053c6c((unsigned char*)var7)) + 0x54;
            var4 = var8 + 0x400;
            var3 = 0;
        } else {
            var4 = var1 + 0xc;
        }
    }
    void* var9 = FindMenuItemInfoPanel_ov004_02157088((void*)arg0, 7);
    int var10 = GetMenuGridCursorIndex_ov004_02156e2c((void*)arg0, 0x63);
    if (var9 != 0) {
        SetItemInfoPanelItem_ov023_021dcae0((ItemInfoPanel_ov003_02178910*)((void*)var9), (short)(((short*)var4)[var3 + var10]));
    }
    return 0;
}

struct Struct_01ff8b48_20 {
    void* unknown_0_;
    void* unknown_4_;
    unsigned int unknown_8_;
    unsigned short unknown_c_;
    unsigned short unknown_e_;
};
struct Struct_01ff8b48_21 {
    unsigned int unknown_0_0_ : 12;
    unsigned int unknown_1_4_ : 20;
    Struct_01ff8b48_20* unknown_4_;
};
struct Struct_ov004_0215bf94 {
    unsigned char unknown_0_[0x2d];
    unsigned char savedMusicVolumeLevel_2d_;
    unsigned char unknown_2e_[0x8c - 0x2e];
    Struct_01ff8b48_21 itemNames_8c_;
    unsigned char unknown1_94_[4];
    void* pItemNameBuffer_98_;
};

extern "C" unsigned int GetSubBG0ScreenBase(void);
extern "C" unsigned int GetMainBG3ScreenBase(void);
struct Struct_0209c3b4_2;
extern "C" void PlayMusic_0209c3b4(struct Struct_0209c3b4_2* manager, int musicIndex);
extern "C" void SetMusicVolumeLevel_0209ca70(void* manager, int volumeLevel);
extern "C" void SuspendMapDisplay_020dc2bc(void);
extern "C" int LoadNounTableInPlace_020e56fc(void* nounTable, int fileData, int fileSize);

// USA: PrepareDQVCScreen_ov004_0215bf94
extern "C" ARM int PrepareDQVCScreen_ov004_0215bf94() {
    unsigned short* screenEntry = (unsigned short*)GetSubBG0ScreenBase();
    host_map_row(nullptr, screenEntry, 0x1000, 0);
    int i;
    for (i = 0; i < 0x800; i++) {
        *screenEntry++ = 0;
    }
    memset((void*)GetMainBG3ScreenBase(), 0, 0x1000);
    struct Struct_ov004_0215bf94_2 {
        unsigned char unknown_0_[0xd];
        unsigned char baseMusicIndex_d_0_ : 7;
        unsigned char unknown_d_7_ : 1;
    };
    struct Struct_ov004_0215bf94_3 {
        unsigned char unknown_0_[8];
        Struct_ov004_0215bf94_2* pCurrentMap_8_;
    };
    Struct_ov004_0215bf94_3* zone = (Struct_ov004_0215bf94_3*)GetZone3D_02012fe4();
    unsigned char musicIndex = zone->pCurrentMap_8_->baseMusicIndex_d_0_;
    PlayMusic_0209c3b4((struct Struct_0209c3b4_2*)gMusicManager_02109bf4, musicIndex);
    SetMusicVolumeLevel_0209ca70(gMusicManager_02109bf4, ((Struct_ov004_0215bf94*)data_ov004_021707e0)->savedMusicVolumeLevel_2d_);
    SuspendMapDisplay_020dc2bc();
    BackgroundLoader::AddLockGlobal();
    unsigned int itemNameFileSize;
    void* itemNameFile = ExtractFileFromGP2((const char*)("data/prm/itemname.gp2"), (const char*)("itemname_<LG>.nat"), (unsigned int*)(&itemNameFileSize));
    if (itemNameFileSize <= 0x10800) {
        memcpy(((Struct_ov004_0215bf94*)data_ov004_021707e0)->pItemNameBuffer_98_, itemNameFile, itemNameFileSize);
        LoadNounTableInPlace_020e56fc(&((Struct_ov004_0215bf94*)data_ov004_021707e0)->itemNames_8c_, (int)((Struct_ov004_0215bf94*)data_ov004_021707e0)->pItemNameBuffer_98_, (int)itemNameFileSize);
    }
    BackgroundLoader::RemoveLockGlobal();
    return 0;
}

// USA: func_ov004_0215c064
extern "C" ARM int func_ov004_0215c064(void* arg0) {
	QueueMenuScriptEntry_ov011_021848a0(arg0, 0x50);
	func_ov023_021f65d4(arg0, 2, 8);
	return 0;
}

// USA: func_ov004_0215c08c
extern "C" ARM int func_ov004_0215c08c(void) {
    return 0;
}

// USA: func_ov004_0215c094
extern "C" ARM int func_ov004_0215c094(void* arg0) {
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x387);
    return 0;
}

// USA: func_ov004_0215c0ac
extern "C" ARM int func_ov004_0215c0ac(int arg0) {
	QueueMenuScriptEntry_ov011_021848a0((void*)arg0, 0x65);
	return 0;
}

struct Struct_ov004_0215c0c0 { unsigned int unknown_0_0_ : 7; unsigned int unknown_0_7_ : 25; };
struct Struct_ov004_0215c0c0_2 { char unknown_0_[0xf6c]; int unknown_f6c_; };

// USA: func_ov004_0215c0c0
extern "C" ARM int func_ov004_0215c0c0(void* arg0) {
    int var0 = GetMenuGridCursorIndex_ov004_02156e2c(arg0, 0x5b);
    if (var0 < 0) return 0;
    void* var1 = GetDQVCEntry_ov004_021570a4(arg0, var0 & 0xff);
    if (!var1) return 0;
    struct Struct_ov004_0215c0c0_2* var2 = (struct Struct_ov004_0215c0c0_2*)GetParty_02010828(GameState::GetInstance());
    struct Struct_ov004_0215c0c0* var3 = (struct Struct_ov004_0215c0c0*)((char*)var1 + 4);
    unsigned char var4 = data_ov004_021707e0[0x11];
    unsigned int var5 = var3->unknown_0_7_;
    int var6 = var4 * var5;
    var3->unknown_0_0_ = var3->unknown_0_0_ - var4;
    unsigned char var7 = data_ov004_021707e0[0x11];
    unsigned int var8 = var3->unknown_0_7_;
    int var9 = var7 * var8;
    var2->unknown_f6c_ -= var9;
    data_ov004_021707e0[0x9d] = 1;
    if (var6 >= 50000) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x2366);
    } else {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x2364);
    }
    return 0;
}

// USA: func_ov004_0215c194
extern "C" ARM int func_ov004_0215c194(void* arg0) {
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x39f);
    return 0;
}
extern "C" void DrawMenuWindowContents_ov023_021f8240(void*, void*);

class Struct_ov004_0215c1ac {
public:
    virtual void inline_ov004_0215c1ac(); virtual void inline_ov004_0215c1ac_2(); virtual void inline_ov004_0215c1ac_3(); virtual void inline_ov004_0215c1ac_4();
    virtual void inline_ov004_0215c1ac_5(); virtual void inline_ov004_0215c1ac_6(); virtual void inline_ov004_0215c1ac_7(); virtual void inline_ov004_0215c1ac_8();
    virtual void inline_ov004_0215c1ac_9(); virtual void inline_ov004_0215c1ac_10(); virtual void inline_ov004_0215c1ac_11(); virtual void inline_ov004_0215c1ac_12();
    virtual void inline_ov004_0215c1ac_13(); virtual void inline_ov004_0215c1ac_14(); virtual void inline_ov004_0215c1ac_15(); virtual void inline_ov004_0215c1ac_16();
    virtual void inline_ov004_0215c1ac_17(); virtual void inline_ov004_0215c1ac_18(); virtual void inline_ov004_0215c1ac_19(); virtual void inline_ov004_0215c1ac_20();
    virtual void inline_ov004_0215c1ac_21(); virtual void inline_ov004_0215c1ac_22(); virtual void inline_ov004_0215c1ac_23(); virtual void inline_ov004_0215c1ac_24();
    virtual void inline_ov004_0215c1ac_25(); virtual void inline_ov004_0215c1ac_26(); virtual void inline_ov004_0215c1ac_27(); virtual void inline_ov004_0215c1ac_28();
    virtual void inline_ov004_0215c1ac_29(); virtual void inline_ov004_0215c1ac_30(); virtual void inline_ov004_0215c1ac_31(); virtual void inline_ov004_0215c1ac_32();
    virtual void inline_ov004_0215c1ac_33(); virtual void inline_ov004_0215c1ac_34(); virtual void inline_ov004_0215c1ac_35(); virtual void inline_ov004_0215c1ac_36();
    virtual void inline_ov004_0215c1ac_37(); virtual void inline_ov004_0215c1ac_38(); virtual void inline_ov004_0215c1ac_39(); virtual void inline_ov004_0215c1ac_40();
    virtual void inline_ov004_0215c1ac_41(); virtual void inline_ov004_0215c1ac_42(); virtual void inline_ov004_0215c1ac_43(); virtual void inline_ov004_0215c1ac_44();
    virtual void inline_ov004_0215c1ac_45(); virtual void inline_ov004_0215c1ac_46(); virtual void inline_ov004_0215c1ac_47(); virtual void inline_ov004_0215c1ac_48();
    virtual void inline_ov004_0215c1ac_49(); virtual void inline_ov004_0215c1ac_50(); virtual void inline_ov004_0215c1ac_51(); virtual void inline_ov004_0215c1ac_52();
    virtual void inline_ov004_0215c1ac_53(); virtual void inline_ov004_0215c1ac_54();
    virtual void inline_ov004_0215c1ac_55(int arg0);
};

// USA: func_ov004_0215c1ac
extern "C" ARM int func_ov004_0215c1ac(void* arg0) {
    for (int var0 = 0; var0 < 8; var0++) {
        void* var1 = FindMenuTextLabel_ov004_02156f04(arg0, var0 + 0x44c);
        *(unsigned char*)((char*)var1 + 0x45) &= ~1;
        ((Struct_ov004_0215c1ac*)var1)->inline_ov004_0215c1ac_55(0xf);
    }
    void* var2 = FindMenuWindow_ov004_02156f6c(arg0, 0x17);
    if (var2) {
        DrawMenuWindowContents_ov023_021f8240(var2, arg0);
    }
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x6b);
    return 0;
}

// USA: func_ov004_0215c228
extern "C" ARM int func_ov004_0215c228(int arg0) {
	QueueMenuScriptEntry_ov011_021848a0((void*)arg0, 0x6a);
	return 0;
}

// USA: func_ov004_0215c23c
extern "C" ARM int func_ov004_0215c23c(int arg0) {
	QueueMenuScriptEntry_ov011_021848a0((void*)arg0, 0x6c);
	return 0;
}

// USA: func_ov004_0215c250
extern "C" ARM int func_ov004_0215c250(void* arg0) {
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x396);
    return 0;
}

extern "C" int func_ov004_021589e8(void*);

// USA: func_ov004_0215c268
extern "C" ARM int func_ov004_0215c268(void* arg0) {
	int var0;
	unsigned char* var1 = (unsigned char*)((char*)data_ov004_021707e0);
	if (var1[0x30] == 0) goto skip;
	{
		FontLoader_0208cb08* var2 = GetFontLoader_02094a00();
		unsigned char* var3 = (unsigned char*)((char*)data_ov004_021707e0);
		if (var3[0x2c] != 0) goto elseBranch;
		RequestFontLoad_02094b34(var2, 0x72, 0x202, 0, 0);
		{
			unsigned char* var4 = (unsigned char*)((char*)data_ov004_021707e0);
			var4[0x2c] = var4[0x2c] + 1;
		}
		var0 = 1;
		goto done;
	elseBranch:
		if (UpdateFontLoad_02094b4c(var2)) {
			unsigned char* var5 = (unsigned char*)((char*)data_ov004_021707e0);
			var5[0x2c] = 0;
			goto skip;
		}
		var0 = 1;
		goto done;
	}
skip:
	func_ov004_021589e8(arg0);
	var0 = 0;
done:
	return var0;
}

void* LoadFileIntoMemory(const char* path, void* buffer, unsigned int* outLength);
extern unsigned char g_fileScratchSpace[0x30000] __attribute__((aligned(4)));
extern "C" void* func_ov004_0215c448(void* arg0);
extern "C" void* func_ov004_0215c474(void* arg0);
extern "C" ARM int InitSPRSpriteMenuObject_ov023_021f6f20(void* object, int menu, int id, int heapId, int textureNodeId, unsigned int fileName);
extern "C" ARM void* GetMenuObjectSprite_ov023_021f7318(void* object);
extern "C" ARM void func_ov023_021f7320(void* arg0);

struct TextureVRAMArea_0203d028;

struct MenuObjectList_ov004_0215c30c;
struct MenuObject_ov004_0215c30c_2;
extern "C" void AppendMenuObject_ov023_021f67ac(struct MenuObjectList_ov004_0215c30c* objectList, struct MenuObject_ov004_0215c30c_2* object);

static inline char* inline_ov004_0215c30c(GameResources* arg0, int arg1) { return arg0->unknown_2cc_ + arg1 * 0x70; }

struct Struct_ov004_0215c30c_3 {
    int unknown_0_[0xac / 4];
};

// USA: AddDQVCShopkeeperSprite_ov004_0215c30c
extern "C" ARM int AddDQVCShopkeeperSprite_ov004_0215c30c(void* menu) {
    void* heap = func_ov011_021845f8((unsigned char*)menu, (int)6);
    if (heap == 0) return 0;

    ((SafeAllocator*)((char*)heap + 4))->GetSizeWithLargestBlockRemoved();
    void* object = ((SafeAllocator*)((char*)heap + 4))->Allocate(0xac);
    if (object == 0) return 0;

    Struct_ov004_0215c30c_3 objectTemplate;
    func_ov004_0215c448(&objectTemplate);
    memcpy(object, &objectTemplate, sizeof(objectTemplate));

    if (InitSPRSpriteMenuObject_ov023_021f6f20(object, (int)menu, 0x6a4, 6, 0, 0) == 0) {
        int var3 = 0;
        func_ov004_0215c474(&objectTemplate);
        return var3;
    }

    BackgroundLoader::AddLockGlobal();
    unsigned int spriteFileSize;
    void* spriteFile = LoadFileIntoMemory("data/menu/dqa_rox.spr", g_fileScratchSpace, &spriteFileSize);
    char* textureArena = inline_ov004_0215c30c(GetGameResources(), 0);
    void* sprite = GetMenuObjectSprite_ov023_021f7318(object);
    ((TextureArena*)((struct TextureVRAMArea_0203d028*)textureArena))->Reset();
    ((TextureArena*)(textureArena))->Restore();
    ((SPRSprite*)(sprite))->Reset();
    if (spriteFile != 0) {
        ((SPRSprite*)(sprite))->LoadFromSPR((const void*)((int)spriteFile), spriteFileSize, (SafeAllocator*)((int)((char*)heap + 4)));
    }
    ((TextureArena*)(textureArena))->Save();
    BackgroundLoader::RemoveLockGlobal();
    func_ov023_021f7320(object);
    AppendMenuObject_ov023_021f67ac((struct MenuObjectList_ov004_0215c30c*)GetMenuObjectList_ov011_021849c8(menu), (struct MenuObject_ov004_0215c30c_2*)object);

    int var8 = 0;
    func_ov004_0215c474(&objectTemplate);
    return var8;
}

struct SPRSpriteNames_0204719c;
extern int data_ov023_021fe3e4;

// USA: func_ov004_0215c448
extern "C" ARM void* func_ov004_0215c448(void* arg0) {
    SPRSpriteNames_0204719c* var0 = (SPRSpriteNames_0204719c*)((char*)arg0 + 0x34);
    void* var1 = (char*)arg0 + 0x20;
    *(void**)arg0 = &data_ov023_021fe3e4;
    ((SPRSprite::Names*)(var0))->Reset();
    ((SPRSprite*)(var1))->Reset();
	return arg0;
}

struct Struct_02012fa4;

// USA: func_ov004_0215c474
extern "C" ARM void* func_ov004_0215c474(void* arg0) {
    ((SPRSprite*)((struct Struct_02012fa4*)((int)arg0 + 0x20)))->Release();
    ((SPRSprite::Names*)((struct SPRSpriteNames_0204719c*)((int)arg0 + 0x34)))->Reset();
    return arg0;
}

// USA: func_ov004_0215c494
extern "C" ARM int func_ov004_0215c494(void* arg0) {
    int var0 = GetMenuGridCursorIndex_ov004_02156e2c(arg0, 0x5b);
    if (var0 < 0) {
        return 0;
    }
    void* var1 = GetDQVCEntry_ov004_021570a4(arg0, (unsigned char)var0);
    if (!var1) {
        return 0;
    }
    unsigned char var2 = data_ov004_021707e0[0x11];
    data_ov004_021707e0[0x11] = 1;
    if (data_ov004_021707e0[0x11] < var2) {
        func_ov023_021f66bc(arg0, 0x25c, (void*)1);
    }
    ShowDQVCPurchaseCountAndTotal_ov004_02159384(arg0);
    return 0;
}

struct Struct_ov004_0215c50c { short unknown_0_; short unknown_2_; int unknown_4_; };

// USA: func_ov004_0215c50c
extern "C" ARM int func_ov004_0215c50c(void* arg0) {
    int var0 = GetMenuGridCursorIndex_ov004_02156e2c(arg0, 0x5b);
    if (var0 < 0) return 0;

    Struct_ov004_0215c50c* var1 = (Struct_ov004_0215c50c*)GetDQVCEntry_ov004_021570a4(arg0, (unsigned char)var0);
    if (!var1) return 0;

    unsigned char var2 = data_ov004_021707e0[0x11];
    data_ov004_021707e0[0x11] = (unsigned char)((unsigned int)(var1->unknown_4_ << 25) >> 25);

    void* var3 = GetParty_02010828(GameState::GetInstance());
    unsigned int var4 = (unsigned int)var1->unknown_4_ >> 7;
    unsigned int var5 = data_ov004_021707e0[0x11] * var4;
    int var6 = *(int*)((char*)var3 + 0xf6c);
    if ((unsigned int)var6 < var5) {
        unsigned int var7 = (unsigned int)var6 / var4;
        data_ov004_021707e0[0x11] = (unsigned char)var7;
        if (data_ov004_021707e0[0x11] < 1) data_ov004_021707e0[0x11] = 1;
    }

    int var8 = FindMenuItemTable_ov004_02156fd4(arg0, 5);
    if (!var8) return 0;

    short var9 = *(short*)(data_ov004_021707e0 + 0xe);
    ItemData_0201099c_9* var10 = FindItemData_020dedd0((ItemTable_0201099c_10*)var8, var9);
    if (!var10) return 0;

    int var11 = *(int*)((char*)var10 + 8);
    int var12 = GetDQVCItemRemainingCapacity_ov004_0215799c(var3, var1->unknown_0_, (unsigned int)(var11 << 28) >> 28, *(short*)(data_ov004_021707e0 + 0x3a));

    if (data_ov004_021707e0[0x11] >= (unsigned int)var12) {
        data_ov004_021707e0[0x11] = (unsigned char)var12;
        if (data_ov004_021707e0[0x11] < 1) data_ov004_021707e0[0x11] = 1;
    }

    if (data_ov004_021707e0[0x11] == 0) data_ov004_021707e0[0x11] = 1;

    if (var2 < data_ov004_021707e0[0x11]) {
        func_ov023_021f66bc(arg0, 0x25b, (void*)1);
    }

    ShowDQVCPurchaseCountAndTotal_ov004_02159384(arg0);
    return 0;
}

typedef void (*Type_01ff8b48_14)(void*, int);
struct Struct_ov004_0215c684 { char unknown_0_[0xe0]; Type_01ff8b48_14 unknown_e0_; };
struct Struct_ov004_0215c684_2 { Struct_ov004_0215c684* unknown_0_; };

// USA: func_ov004_0215c684
extern "C" ARM int func_ov004_0215c684(void* arg0) {
    if (data_ov004_021707e0[0x6e] > 1) {
        data_ov004_021707e0[0x6e] = 1;
        Struct_ov004_0215c684_2* var0 = ((Struct_ov004_0215c684_2*)FindMenuNumber_ov004_02156f38(arg0, 0x25a));
        if (var0) {
            var0->unknown_0_->unknown_e0_(var0, data_ov004_021707e0[0x6e]);
        }
        int var1 = ((int)FindMenuWindow_ov004_02156f6c(arg0, 0x19));
        if (var1) {
            RedrawMenuWindow_ov023_021f809c((void*)var1, arg0);
        }
    }
    return 0;
}

typedef void (*Type_01ff8b48_15)(void*, int);
struct Struct_ov004_0215c6fc { char unknown_0_[0xe0]; Type_01ff8b48_15 unknown_e0_; };
struct Struct_ov004_0215c6fc_2 { Struct_ov004_0215c6fc* unknown_0_; };

// USA: func_ov004_0215c6fc
extern "C" ARM int func_ov004_0215c6fc(void* arg0) {
    if (data_ov004_021707e0[0x6e] < data_ov004_021707e0[0x6f]) {
        data_ov004_021707e0[0x6e] = data_ov004_021707e0[0x6f];
        Struct_ov004_0215c6fc_2* var0 = ((Struct_ov004_0215c6fc_2*)FindMenuNumber_ov004_02156f38(arg0, 0x25a));
        if (var0) {
            var0->unknown_0_->unknown_e0_(var0, data_ov004_021707e0[0x6e]);
        }
        int var1 = ((int)FindMenuWindow_ov004_02156f6c(arg0, 0x19));
        if (var1) {
            RedrawMenuWindow_ov023_021f809c((void*)var1, arg0);
        }
    }
    return 0;
}

struct Struct_ov004_0215c774 {
    unsigned int unknown_0_;
    SafeAllocator allocator_4_;
};

struct MenuObject_ov004_0215c30c_2 {
    char unknown_0_[6];
    unsigned short id_6_;
    char unknown_8_[12];
    MenuObject_ov004_0215c30c_2* pPrevious_14_;
    MenuObject_ov004_0215c30c_2* pNext_18_;
};

struct Struct_ov004_0215c774_2 {
    MenuObject_ov004_0215c30c_2 menuObject_0_;
    char unknown_1c_[0x90];
};

struct Struct_ov004_0215c774_3 {
    unsigned int unknown_0_;
    char textureArena_4_[0x70];
};

struct Struct_ov004_0215c774_4 {
    char unknown_0_[0x18];
    unsigned int unknown_18_0_ : 12;
    unsigned int month_19_4_ : 4;
    unsigned int unknown_1a_0_ : 16;
};
extern "C" void* func_ov004_0215c448(void*);
extern "C" void* func_ov004_0215c474(void*);
extern "C" int InitSPRSpriteMenuObject_ov023_021f6f20(void*, int, int, int, int, unsigned int);
extern "C" void* GetMenuObjectSprite_ov023_021f7318(void*);
extern "C" Struct_ov004_0215c774_3* FindMenuTextureNode_ov011_0218466c(void*, unsigned short);
extern "C" void func_ov023_021f7320(void*);
extern "C" void AppendMenuObject_ov023_021f67ac(MenuObjectList_ov004_0215c30c*, MenuObject_ov004_0215c30c_2*);

// USA: AddDQVCBackgroundSprite_ov004_0215c774
extern "C" ARM int AddDQVCBackgroundSprite_ov004_0215c774(void* menu) {
    Struct_ov004_0215c774* heap = ((Struct_ov004_0215c774*)func_ov011_021845f8((unsigned char*)menu, (int)10));
    if (heap == 0) return 0;
    heap->allocator_4_.GetSizeWithLargestBlockRemoved();
    Struct_ov004_0215c774_2* object = (Struct_ov004_0215c774_2*)heap->allocator_4_.Allocate(sizeof(Struct_ov004_0215c774_2));
    if (object == 0) return 0;
    Struct_ov004_0215c774_2 objectTemplate;
    func_ov004_0215c448(&objectTemplate);
    memcpy(object, &objectTemplate, sizeof(objectTemplate));
    if (InitSPRSpriteMenuObject_ov023_021f6f20(object, (int)menu, 0x640, 10, 0, 0) == 0) {
        func_ov004_0215c474(&objectTemplate);
        return 0;
    }
    char archivePath[32];
    char spriteFileName[32];
    __clear(archivePath, (unsigned int)(sizeof(archivePath)));
    __clear(spriteFileName, (unsigned int)(sizeof(spriteFileName)));
    sprintf(archivePath, "data/menu/dqa_%02d.gp2", ((Struct_ov004_0215c774_4*)data_ov004_021707e0)->month_19_4_);
    sprintf(spriteFileName, "dqa_%02d_<LG>.spr", ((Struct_ov004_0215c774_4*)data_ov004_021707e0)->month_19_4_);
    BackgroundLoader::AddLockGlobal();
    unsigned int spriteFileSize;
    void* spriteFile = ExtractFileFromGP2((const char*)(archivePath), (const char*)(spriteFileName), (unsigned int*)(&spriteFileSize));
    void* sprite = GetMenuObjectSprite_ov023_021f7318(object);
    Struct_ov004_0215c774_3* textureNode = FindMenuTextureNode_ov011_0218466c(menu, 0);
    char* textureArena = textureNode->textureArena_4_;
    ((TextureArena*)(textureArena))->Restore();
    ((SPRSprite*)(sprite))->Reset();
    if (spriteFile != 0) {
        ((SPRSprite*)(sprite))->LoadFromSPR((const void*)((int)spriteFile), spriteFileSize, (SafeAllocator*)((int)&heap->allocator_4_));
    }
    ((TextureArena*)(textureArena))->Save();
    BackgroundLoader::RemoveLockGlobal();
    func_ov023_021f7320(object);
    AppendMenuObject_ov023_021f67ac(((MenuObjectList_ov004_0215c30c*)GetMenuObjectList_ov011_021849c8(menu)), &object->menuObject_0_);
    func_ov004_0215c474(&objectTemplate);
    return 0;
}

struct Struct_01ff8b48_18 {
    short unknown_0_;
    unsigned short unknown_2_;
    unsigned int unknown_4_0_ : 7;
    unsigned int unknown_4_7_ : 25;
    unsigned char unknown_8_[0x20];
};

struct Struct_ov004_0215c900 {
    short unknown_0_;
    unsigned short unknown_2_;
    Struct_01ff8b48_18 unknown_4_[6];
    Struct_ov004_021589e8 unknown_f4_;
    short unknown_f8_;
    unsigned short unknown_fa_;
    unsigned short unknown_fc_;
    unsigned short unknown_fe_;
    Struct_ov004_021589e8 unknown_100_;
    Struct_ov004_021589e8 unknown_104_;
    unsigned int unknown_108_;
    unsigned short unknown_10c_0_ : 13;
    unsigned short unknown_10d_5_ : 3;
    unsigned short unknown_10e_;
};

// USA: func_ov004_0215c900
extern "C" ARM int func_ov004_0215c900(void* arg0) {
    const Struct_ov004_0215c900* var0 = (const Struct_ov004_0215c900*)((const char*)GameState::GetInstance() + 0x5e6c);
    if (var0->unknown_10c_0_ & 0x20) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 2);
    } else {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 1);
    }
    return 0;
}

// USA: func_ov004_0215c948
extern "C" ARM int func_ov004_0215c948(int arg0) {
	QueueMenuScriptEntry_ov011_021848a0((void*)arg0, 0x384);
	return 0;
}

// USA: func_ov004_0215c95c
extern "C" ARM int func_ov004_0215c95c(void* arg0) {
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x395);
    return 0;
}
extern "C" void SetGlobalFlags_020466e4(unsigned int* globalFlags, unsigned int mask);
extern "C" int UpdateSaveProgress_020aad1c(void* progress, void* scratchBuffer, int saveOptions, int isQuickSave);
extern "C" int func_ov004_0215b1d4(void* arg0);
extern "C" void* func_ov017_021b1fc0(void* arg0);
struct Struct_ov004_0215c974;
extern "C" void func_ov011_02184534(struct Struct_ov004_0215c974* arg0, int arg1, int arg2);
extern "C" void StartMessage_0204500c(void*, const char*, int, int);

struct Struct_ov004_0215c974_2 { unsigned char baseMusicIndex_0_0_ : 7; unsigned char unknown_0_7_ : 1; };

enum { Enum_ov004_0215c974_620 = 0x26c, Enum_ov004_0215c974_15176 = 0x3b48, Enum_ov004_0215c974_92 = 0x5c, Enum_ov004_0215c974_2400 = 0x960, Enum_ov004_0215c974_2456 = 0x998 };

// USA: SaveAfterDQVCConnection_ov004_0215c974
extern "C" ARM int SaveAfterDQVCConnection_ov004_0215c974(void* menu) {
    void* globalFlags;
    bool isSaveFinished;
    char* var2;
    int messageWindow;
    char* messageText;
    struct StringList_02072a68_2* stringList;
    const char* savedText;
    int savedTextLength;
    char* fileRecord;
    char* fileData;
    int i;

    func_ov023_021f6600(menu, 0x36, 8);

    globalFlags = func_020d6c00();
    SetGlobalFlags_020466e4((unsigned int*)globalFlags, 0x80);

    BackgroundLoader::AddLockGlobal();
    BackgroundLoader::FreeAllocationsGlobal();
    isSaveFinished = UpdateSaveProgress_020aad1c(data_ov004_021707e0 + 0x84, g_fileScratchSpace, 0xa, 0) != 0;
    BackgroundLoader::RemoveLockGlobal();
    if (!isSaveFinished) return 1;

    ClearGlobalFlags_020466f4((struct GlobalFlags_02038598_4*)globalFlags, 0x80);

    func_ov023_021f65d4(menu, 0x36, 8);

    messageWindow = GetMessageWindow_020421a0();
    messageText = *(char**)((char*)messageWindow + Enum_ov004_0215c974_92);
    memset(messageText, 0, Enum_ov004_0215c974_2400);

    var2 = (char*)GameState::GetInstance() + Enum_ov004_0215c974_620;
    stringList = (struct StringList_02072a68_2*)FindMenuStringList_ov004_02157018(menu, 4);

    savedText = (const char*)FindStringInList_02072a68(stringList, 0x21);
    savedTextLength = strlen(savedText);
    memcpy(messageText, savedText, savedTextLength);
    messageText += savedTextLength;

    if (data_ov004_021707e0[0x15] != 0) {
        func_ov004_0215b1d4(menu);
        void* zone = GetZone3D_02012fe4();
        Struct_ov004_0215c974_2* mapMusic = (Struct_ov004_0215c974_2*)((char*)(*(void**)((char*)zone + 8)) + 0xd);
        PlayMusic_0209c3b4((struct Struct_0209c3b4_2*)gMusicManager_02109bf4, mapMusic->baseMusicIndex_0_0_);
        SetMusicVolumeLevel_0209ca70(gMusicManager_02109bf4, data_ov004_021707e0[0x2d]);
    } else if (data_ov004_021707e0[0x14] != 0) {
        void* gameResources = GetGameResources();
        void* wirelessTask = *(void**)((char*)gameResources + Enum_ov004_0215c974_15176);
        fileRecord = (char*)func_ov017_021b1fc0(wirelessTask);
        fileData = *(char**)((char*)wirelessTask + 0x34);

        for (i = 0; i < 4; i++) {
            if (strstr((char*)fileRecord + 0x88, "info")) {
                func_ov011_02184534((struct Struct_ov004_0215c974*)menu, (int)fileData, *(int*)((char*)fileRecord + 0xac));
                break;
            }
            fileData += *(int*)((char*)fileRecord + 0xac);
            fileRecord += 0xb0;
        }

        if (i != 4) {
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x394);
        } else {
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x3ad);
        }

        int dqvcFlags = *(unsigned short*)(var2 + 0x5d00 + 0xc);
        dqvcFlags = dqvcFlags << 0x13;
        dqvcFlags = (unsigned)dqvcFlags >> 0x13;
        if (dqvcFlags & 0x40) {
            const char* newQuestText = (const char*)FindStringInList_02072a68(stringList, 0x1c);
            int newQuestTextLength = strlen(newQuestText);
            memcpy(messageText, newQuestText, newQuestTextLength);
            messageText += newQuestTextLength;
        }
        dqvcFlags = *(unsigned short*)(var2 + 0x5d00 + 0xc);
        dqvcFlags = dqvcFlags << 0x13;
        dqvcFlags = (unsigned)dqvcFlags >> 0x13;
        if (dqvcFlags & 0x200) {
            const char* specialGuestText = (const char*)FindStringInList_02072a68(stringList, 0x1f);
            memcpy(messageText, specialGuestText, strlen(specialGuestText));
        }
    }

    StartMessage_0204500c((void*)messageWindow, *(char**)((char*)messageWindow + Enum_ov004_0215c974_92), 0, 0xe3);
    *(int*)((char*)messageWindow + Enum_ov004_0215c974_2456) = 1;
    return 0;
}

// USA: func_ov004_0215cbec
extern "C" ARM int func_ov004_0215cbec(void* arg0) {
    func_ov023_021f65d4(arg0, 2, 8);
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x68);
    return 0;
}

// USA: func_ov004_0215cc14
extern "C" ARM int func_ov004_0215cc14(void* arg0) {
    func_ov023_021f65d4(arg0, 2, 8);
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x396);
    return 0;
}

// USA: func_ov004_0215cc40
extern "C" ARM int func_ov004_0215cc40(void* arg0) {
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x3b1);
    return 0;
}

extern "C" void MoveDQVCPriceDigitArrows_ov004_021578a8(void* menu);

// USA: func_ov004_0215cc58
extern "C" ARM int func_ov004_0215cc58(void* arg0) {
	if (data_ov004_021707e0[0x3e] < 6) {
		data_ov004_021707e0[0x3e]++;
	}
	MoveDQVCPriceDigitArrows_ov004_021578a8(arg0);
	return 0;
}

// USA: func_ov004_0215cc84
extern "C" ARM int func_ov004_0215cc84(void* arg0) {
	if (data_ov004_021707e0[0x3e] != 0) {
		data_ov004_021707e0[0x3e]--;
	}
	MoveDQVCPriceDigitArrows_ov004_021578a8(arg0);
	return 0;
}

// USA: func_ov004_0215ccb0
extern "C" ARM int func_ov004_0215ccb0(void* arg0) {
	((char*)data_ov004_021707e0)[0x3e] = 0;
	MoveDQVCPriceDigitArrows_ov004_021578a8(arg0);
	return 0;
}

// USA: func_ov004_0215ccd4
extern "C" ARM int func_ov004_0215ccd4(void* arg0) {
	((char*)data_ov004_021707e0)[0x3e] = 1;
	MoveDQVCPriceDigitArrows_ov004_021578a8(arg0);
	return 0;
}

// USA: func_ov004_0215ccf8
extern "C" ARM int func_ov004_0215ccf8(void* arg0) {
	((char*)data_ov004_021707e0)[0x3e] = 2;
	MoveDQVCPriceDigitArrows_ov004_021578a8(arg0);
	return 0;
}

// USA: func_ov004_0215cd1c
extern "C" ARM int func_ov004_0215cd1c(void* arg0) {
	((char*)data_ov004_021707e0)[0x3e] = 3;
	MoveDQVCPriceDigitArrows_ov004_021578a8(arg0);
	return 0;
}

// USA: func_ov004_0215cd40
extern "C" ARM int func_ov004_0215cd40(void* arg0) {
	((char*)data_ov004_021707e0)[0x3e] = 4;
	MoveDQVCPriceDigitArrows_ov004_021578a8(arg0);
	return 0;
}

// USA: func_ov004_0215cd64
extern "C" ARM int func_ov004_0215cd64(void* arg0) {
	((char*)data_ov004_021707e0)[0x3e] = 5;
	MoveDQVCPriceDigitArrows_ov004_021578a8(arg0);
	return 0;
}

// USA: func_ov004_0215cd88
extern "C" ARM int func_ov004_0215cd88(void* arg0) {
	((char*)data_ov004_021707e0)[0x3e] = 6;
	MoveDQVCPriceDigitArrows_ov004_021578a8(arg0);
	return 0;
}

struct Struct_ov004_0215cdac { char unknown_0_[0x5c]; short unknown_5c_; short unknown_5e_; };
extern "C" int ShowDQVCItemPage_ov004_02158fec(void*);

// USA: func_ov004_0215cdac
extern "C" ARM int func_ov004_0215cdac(void* arg0) {
    Struct_ov004_0215cdac* var0 = ((Struct_ov004_0215cdac*)FindMenuGrid_ov004_02156ed0(arg0, 0x5b));
    short var1 = var0->unknown_5c_;
    short var2 = var0->unknown_5e_;
    short var3 = var1 + 1;
    if (var2 <= var3) var3 = 0;
    var0->unknown_5c_ = var3;
    var0->unknown_5e_ = var2;
    ShowDQVCItemPage_ov004_02158fec(arg0);
    return 0;
}

struct Struct_ov004_0215cdf0 { char unknown_0_[0x5c]; short unknown_5c_; short unknown_5e_; };

// USA: func_ov004_0215cdf0
extern "C" ARM int func_ov004_0215cdf0(void* arg0) {
    Struct_ov004_0215cdf0* var0 = ((Struct_ov004_0215cdf0*)FindMenuGrid_ov004_02156ed0(arg0, 0x5b));
    short var1 = var0->unknown_5c_;
    short var2 = var0->unknown_5e_;
    short var3 = var1 - 1;
    if (var3 < 0) var3 = var2 - 1;
    var0->unknown_5c_ = var3;
    var0->unknown_5e_ = var2;
    ShowDQVCItemPage_ov004_02158fec(arg0);
    return 0;
}

struct Struct_ov004_0215ce38 { char unknown_0_[0x5c]; short unknown_5c_; short unknown_5e_; };
extern "C" int ShowDQVCSaleItemPage_ov004_0215a738(void*);

// USA: func_ov004_0215ce38
extern "C" ARM int func_ov004_0215ce38(void* arg0) {
    Struct_ov004_0215ce38* var0 = ((Struct_ov004_0215ce38*)FindMenuGrid_ov004_02156ed0(arg0, 0x63));
    short var1 = var0->unknown_5c_;
    short var2 = var0->unknown_5e_;
    short var3 = var1 + 1;
    if (var2 <= var3) var3 = 0;
    var0->unknown_5c_ = var3;
    var0->unknown_5e_ = var2;
    ShowDQVCSaleItemPage_ov004_0215a738(arg0);
    return 0;
}

struct Struct_ov004_0215ce7c { char unknown_0_[0x5c]; short unknown_5c_; short unknown_5e_; };

// USA: func_ov004_0215ce7c
extern "C" ARM int func_ov004_0215ce7c(void* arg0) {
    Struct_ov004_0215ce7c* var0 = ((Struct_ov004_0215ce7c*)FindMenuGrid_ov004_02156ed0(arg0, 0x63));
    short var1 = var0->unknown_5c_;
    short var2 = var0->unknown_5e_;
    short var3 = var1 - 1;
    if (var3 < 0) var3 = var2 - 1;
    var0->unknown_5c_ = var3;
    var0->unknown_5e_ = var2;
    ShowDQVCSaleItemPage_ov004_0215a738(arg0);
    return 0;
}

struct Struct_ov004_0215cec4 { char unknown_0_[0x32]; short memberSelection_32_[4]; short memberCount_3a_; };

struct Struct_ov004_0216fb70 { int memberIndices_0_[4]; };
extern Struct_ov004_0216fb70 data_ov004_0216fb70;
struct Struct_ov004_0215cec4_2 { short itemId_0_; };
struct Struct_ov004_0215cec4_3 { char unknown_0_[8]; unsigned int category_8_0_ : 4; };
extern "C" int IsItemEquippedByPartyMember_020dd718(int memberIndex, int itemId);

typedef void (*Type_01ff8b48_16)(void*, int);
struct Struct_ov004_0215cec4_4 { char unknown_0_[0xe0]; Type_01ff8b48_16 pSetValue_e0_; };
struct Struct_ov004_0215cec4_5 { Struct_ov004_0215cec4_4* pVtable_0_; };

typedef void (*Type_01ff8b48_17)(void*, int);
struct Struct_ov004_0215cec4_6 { char unknown_0_[0xd8]; Type_01ff8b48_17 pSetColor_d8_; };
struct Struct_ov004_0215cec4_7 { Struct_ov004_0215cec4_6* pVtable_0_; };

class Struct_ov004_0215cec4_8 {
public:
    virtual void inline_ov004_0215cec4(); virtual void inline_ov004_0215cec4_2(); virtual void inline_ov004_0215cec4_3(); virtual void inline_ov004_0215cec4_4();
    virtual void inline_ov004_0215cec4_5(); virtual void inline_ov004_0215cec4_6(); virtual void inline_ov004_0215cec4_7(); virtual void inline_ov004_0215cec4_8();
    virtual void inline_ov004_0215cec4_9(); virtual void inline_ov004_0215cec4_10(); virtual void inline_ov004_0215cec4_11(); virtual void inline_ov004_0215cec4_12();
    virtual void inline_ov004_0215cec4_13(); virtual void inline_ov004_0215cec4_14(); virtual void inline_ov004_0215cec4_15(); virtual void inline_ov004_0215cec4_16();
    virtual void inline_ov004_0215cec4_17(); virtual void inline_ov004_0215cec4_18(); virtual void inline_ov004_0215cec4_19(); virtual void inline_ov004_0215cec4_20();
    virtual void inline_ov004_0215cec4_21(); virtual void inline_ov004_0215cec4_22(); virtual void inline_ov004_0215cec4_23(); virtual void inline_ov004_0215cec4_24();
    virtual void inline_ov004_0215cec4_25(); virtual void inline_ov004_0215cec4_26(); virtual void inline_ov004_0215cec4_27(); virtual void inline_ov004_0215cec4_28();
    virtual void inline_ov004_0215cec4_29(); virtual void inline_ov004_0215cec4_30(); virtual void inline_ov004_0215cec4_31(); virtual void inline_ov004_0215cec4_32();
    virtual void inline_ov004_0215cec4_33(); virtual void inline_ov004_0215cec4_34(); virtual void inline_ov004_0215cec4_35(); virtual void inline_ov004_0215cec4_36();
    virtual void inline_ov004_0215cec4_37(); virtual void inline_ov004_0215cec4_38(); virtual void inline_ov004_0215cec4_39(); virtual void inline_ov004_0215cec4_40();
    virtual void inline_ov004_0215cec4_41(); virtual void inline_ov004_0215cec4_42(); virtual void inline_ov004_0215cec4_43(); virtual void inline_ov004_0215cec4_44();
    virtual void inline_ov004_0215cec4_45(); virtual void inline_ov004_0215cec4_46(); virtual void inline_ov004_0215cec4_47(); virtual void inline_ov004_0215cec4_48();
    virtual void inline_ov004_0215cec4_49(); virtual void inline_ov004_0215cec4_50(); virtual void inline_ov004_0215cec4_51(); virtual void inline_ov004_0215cec4_52();
    virtual void inline_ov004_0215cec4_53(); virtual void inline_ov004_0215cec4_54();
    virtual void inline_ov004_0215cec4_55(int arg0);
    char unknown_4_[0x1c];
    BaseCombatStats* pText_20_;
};
struct Struct_ov004_0215cec4_9 { char unknown_0_[0x38]; short stringId_38_; };

// USA: ShowDQVCEquipComparison_ov004_0215cec4
extern "C" ARM int ShowDQVCEquipComparison_ov004_0215cec4(void* menu) {
    GameState* gameState = GameState::GetInstance();
    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x5b);
    if (cursorIndex < 0) return 0;
    Struct_ov004_0215cec4_2* entry = ((Struct_ov004_0215cec4_2*)GetDQVCEntry_ov004_021570a4(menu, cursorIndex & 0xff));
    if (!entry) return 0;
    ItemTable_0201099c_10* itemTable = ((ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    if (!itemTable) return 0;
    Struct_ov004_0215cec4_3* item = ((Struct_ov004_0215cec4_3*)FindItemData_020dedd0(itemTable, entry->itemId_0_));
    if (!item) return 0;

    EquipStatComparison_020dd7ac comparison;
    InitEquipStatComparison_020dd7ac(&comparison);
    int statLabelIndex = 1;
    if (item->category_8_0_ != 0) statLabelIndex = 3;

    Struct_ov004_0215cec4_9* statLabel = (Struct_ov004_0215cec4_9*)FindMenuTextLabel_ov004_02156f04(menu, 0x1d6);
    if (statLabel) statLabel->stringId_38_ = statLabelIndex + 0xb;

    Struct_ov004_0216fb70 memberIndices = data_ov004_0216fb70;
    int memberCount;
    int i;
    Struct_ov004_0215cec4* screen = (Struct_ov004_0215cec4*)data_ov004_021707e0;
    memberCount = screen->memberCount_3a_;
    for (i = 0; i < memberCount; i++) {
        memberIndices.memberIndices_0_[i] = screen->memberSelection_32_[i];
    }

    for (unsigned char j = 0; j < 4; j++) {
        int memberIndex = memberIndices.memberIndices_0_[j];
        GameObject* member = gameState->GetPartyMemberByIndex(memberIndex);
        if (member) {
            Struct_ov004_0215cec4_8* nameLabel = (Struct_ov004_0215cec4_8*)FindMenuTextLabel_ov004_02156f04(menu, j + 0x1c2);
            if (!nameLabel) return 0;
            nameLabel->pText_20_ = member->baseStats_;
            nameLabel->inline_ov004_0215cec4_55(GetPartyMemberHPColor_020dcc98(memberIndices.memberIndices_0_[j]));
            if (IsItemEquippedByPartyMember_020dd718((signed char)memberIndices.memberIndices_0_[j], entry->itemId_0_)) {
                func_ov023_021f65d4(menu, j + 0x1c6, 8);
                func_ov023_021f65d4(menu, j + 0x1ce, 8);
                func_ov023_021f65d4(menu, j + 0x1ca, 8);
                func_ov023_021f65d4(menu, j + 0x1d2, 8);
                func_ov023_021f6600(menu, j + 0x1d7, 8);
            } else if (GetEquipRestrictions_020dd4c4((signed char)memberIndex, (ItemData_020dd4c4_3*)item)) {
                func_ov023_021f65d4(menu, j + 0x1c6, 8);
                func_ov023_021f65d4(menu, j + 0x1ce, 8);
                func_ov023_021f65d4(menu, j + 0x1ca, 8);
                func_ov023_021f6600(menu, j + 0x1d2, 8);
                func_ov023_021f65d4(menu, j + 0x1d7, 8);
            } else {
                func_ov023_021f6600(menu, j + 0x1c6, 8);
                func_ov023_021f6600(menu, j + 0x1ce, 8);
                func_ov023_021f6600(menu, j + 0x1ca, 8);
                func_ov023_021f65d4(menu, j + 0x1d2, 8);
                func_ov023_021f65d4(menu, j + 0x1d7, 8);

                InitEquipStatComparison_020dd7ac(&comparison);
                unsigned short currentStat, newStat;
                if (item->category_8_0_ == 0) {
                    func_020ddaf4((int)&comparison, memberIndex, (int)item, 0, (int)&currentStat, (int)&newStat);
                } else {
                    func_020ddaf4((int)&comparison, memberIndex, (int)item, 1, (int)&currentStat, (int)&newStat);
                }

                Struct_ov004_0215cec4_5* currentStatNumber = (Struct_ov004_0215cec4_5*)FindMenuNumber_ov004_02156f38(menu, j + 0x1c6);
                if (currentStatNumber) currentStatNumber->pVtable_0_->pSetValue_e0_(currentStatNumber, currentStat);
                Struct_ov004_0215cec4_5* newStatNumber = (Struct_ov004_0215cec4_5*)FindMenuNumber_ov004_02156f38(menu, j + 0x1ca);
                if (newStatNumber) newStatNumber->pVtable_0_->pSetValue_e0_(newStatNumber, newStat);

                Struct_ov004_0215cec4_7* currentStatObject = (Struct_ov004_0215cec4_7*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(menu)), j + 0x1c6);
                if (currentStatObject) currentStatObject->pVtable_0_->pSetColor_d8_(currentStatObject, 0xf);

                if (currentStat == newStat) {
                    Struct_ov004_0215cec4_7* equalStatObject = (Struct_ov004_0215cec4_7*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(menu)), j + 0x1ca);
                    if (equalStatObject) equalStatObject->pVtable_0_->pSetColor_d8_(equalStatObject, 0xf);
                } else if (currentStat < newStat) {
                    Struct_ov004_0215cec4_7* raisedStatObject = (Struct_ov004_0215cec4_7*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(menu)), j + 0x1ca);
                    if (raisedStatObject) raisedStatObject->pVtable_0_->pSetColor_d8_(raisedStatObject, 5);
                } else {
                    Struct_ov004_0215cec4_7* loweredStatObject = (Struct_ov004_0215cec4_7*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(menu)), j + 0x1ca);
                    if (loweredStatObject) loweredStatObject->pVtable_0_->pSetColor_d8_(loweredStatObject, 9);
                }
            }
        } else {
            func_ov023_021f65d4(menu, j + 0x1c2, 8);
            func_ov023_021f65d4(menu, j + 0x1c6, 8);
            func_ov023_021f65d4(menu, j + 0x1ce, 8);
            func_ov023_021f65d4(menu, j + 0x1ca, 8);
            func_ov023_021f65d4(menu, j + 0x1d2, 8);
            func_ov023_021f65d4(menu, j + 0x1d7, 8);
        }
    }

    void* window = FindMenuWindow_ov004_02156f6c(menu, 0x17);
    if (window) RedrawMenuWindow_ov023_021f809c(window, menu);
    return 0;
}
struct Party_02053f7c;
extern "C" short CountOwnedItem_02086aec(struct Party_02053f7c* party, int itemId);
extern "C" int func_ov023_021f6f10(void*);
struct Struct_02000c9c_8;
extern "C" unsigned char func_0200fb08(struct Struct_02000c9c_8*);

struct Struct_ov004_0215d384 { int x_0_; int y_4_; int z_8_; };

class Struct_ov004_0215d384_2 {
public:
    virtual void inline_ov004_0215d384(); virtual void inline_ov004_0215d384_2(); virtual void inline_ov004_0215d384_3(); virtual void inline_ov004_0215d384_4();
    virtual void inline_ov004_0215d384_5(); virtual void inline_ov004_0215d384_6(); virtual void inline_ov004_0215d384_7(); virtual void inline_ov004_0215d384_8();
    virtual void inline_ov004_0215d384_9(); virtual void inline_ov004_0215d384_10(); virtual void inline_ov004_0215d384_11(); virtual void inline_ov004_0215d384_12();
    virtual void inline_ov004_0215d384_13(); virtual void inline_ov004_0215d384_14(); virtual void inline_ov004_0215d384_15(); virtual void inline_ov004_0215d384_16();
    virtual void inline_ov004_0215d384_17(); virtual void inline_ov004_0215d384_18(); virtual void inline_ov004_0215d384_19(); virtual void inline_ov004_0215d384_20();
    virtual void inline_ov004_0215d384_21(); virtual void inline_ov004_0215d384_22(); virtual void inline_ov004_0215d384_23(); virtual void inline_ov004_0215d384_24();
    virtual void inline_ov004_0215d384_25(); virtual void inline_ov004_0215d384_26(); virtual void inline_ov004_0215d384_27(); virtual void inline_ov004_0215d384_28();
    virtual void inline_ov004_0215d384_29(); virtual void inline_ov004_0215d384_30(); virtual void inline_ov004_0215d384_31(); virtual void inline_ov004_0215d384_32();
    virtual void inline_ov004_0215d384_33(); virtual void inline_ov004_0215d384_34(); virtual void inline_ov004_0215d384_35(); virtual void inline_ov004_0215d384_36();
    virtual void inline_ov004_0215d384_37(); virtual void inline_ov004_0215d384_38(); virtual void inline_ov004_0215d384_39(); virtual void inline_ov004_0215d384_40();
    virtual void inline_ov004_0215d384_41(); virtual void inline_ov004_0215d384_42(); virtual void inline_ov004_0215d384_43(); virtual void inline_ov004_0215d384_44();
    virtual void inline_ov004_0215d384_45(); virtual void inline_ov004_0215d384_46(); virtual void inline_ov004_0215d384_47(); virtual void inline_ov004_0215d384_48();
    virtual void inline_ov004_0215d384_49(); virtual void inline_ov004_0215d384_50(); virtual void inline_ov004_0215d384_51(); virtual void inline_ov004_0215d384_52();
    virtual void inline_ov004_0215d384_53(); virtual void inline_ov004_0215d384_54(); virtual void inline_ov004_0215d384_55(); virtual void inline_ov004_0215d384_56();
    virtual void inline_ov004_0215d384_57(int arg0);
};

class Struct_ov004_0215d384_3 {
public:
    virtual void inline_ov004_0215d384_58(); virtual void inline_ov004_0215d384_59(); virtual void inline_ov004_0215d384_60(); virtual void inline_ov004_0215d384_61();
    virtual void inline_ov004_0215d384_62(); virtual void inline_ov004_0215d384_63(); virtual void inline_ov004_0215d384_64();
    virtual void inline_ov004_0215d384_65(const Struct_ov004_0215d384& arg0);
};

// USA: ShowSelectedDQVCItemOwnedCount_ov004_0215d384
extern "C" ARM int ShowSelectedDQVCItemOwnedCount_ov004_0215d384(void* menu) {
    GameState* gameState = GameState::GetInstance();
    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x5b);
    if (cursorIndex < 0) return 0;
    void* entry = GetDQVCEntry_ov004_021570a4(menu, cursorIndex & 0xff);
    if (!entry) return 0;
    Struct_ov004_0215d384_2* ownedCountNumber = (Struct_ov004_0215d384_2*)FindMenuNumber_ov004_02156f38(menu, 0x1dc);
    if (!ownedCountNumber) return 0;

    int ownedCount = CountOwnedItem_02086aec((struct Party_02053f7c*)GetParty_02010828(gameState), *(short*)entry);
    ownedCountNumber->inline_ov004_0215d384_57(ownedCount);

    void* window = FindMenuWindow_ov004_02156f6c(menu, 0x1b);
    if (window) RedrawMenuWindow_ov023_021f809c(window, menu);

    Struct_ov004_0215d384_3* ownedCountLabel = (Struct_ov004_0215d384_3*)FindMenuObjectById_ov023_021f6880((void**)(GetMenuObjectList_ov011_021849c8(menu)), 0x1dd);
    if (!ownedCountLabel) return 0;
    if (func_ov023_021f6f10(ownedCountLabel) != 8) return 0;

    Struct_ov004_0215d384 labelPosition;
    labelPosition.y_4_ = 0x4000;
    labelPosition.z_8_ = 0;
    int language = ((int)func_0200fb08((struct Struct_02000c9c_8*)gameState));
    switch (language) {
    case 1: labelPosition.x_0_ = 0x14000; ownedCountLabel->inline_ov004_0215d384_65(labelPosition); break;
    case 2: labelPosition.x_0_ = 0xe000; ownedCountLabel->inline_ov004_0215d384_65(labelPosition); break;
    case 3: labelPosition.x_0_ = 0xb000; ownedCountLabel->inline_ov004_0215d384_65(labelPosition); break;
    case 4: labelPosition.x_0_ = 0x6000; ownedCountLabel->inline_ov004_0215d384_65(labelPosition); break;
    case 5: labelPosition.x_0_ = 0x9000; ownedCountLabel->inline_ov004_0215d384_65(labelPosition); break;
    default: break;
    }
    return 0;
}

struct Struct_ov004_0215d534 { char unknown_0_[0x5c]; short page_5c_; short unknown_5e_; };
struct Struct_ov004_0215d534_2 { short unknown_0_; short unknown_2_; unsigned int remainingStock_4_0_ : 7; };
struct Struct_ov004_0215d534_3 { char unknown_0_[0x11]; unsigned char purchaseCount_11_; };

struct LocalWireless_0202b2f0;
extern "C" int GetMenuGridCursorIndex_ov004_02156e2c(void* menu, int id);
extern "C" int func_ov004_0215c0c0(void* arg0);
extern "C" void func_ov017_021d3bbc(int arg0, int arg1, int arg2, int arg3);
extern "C" int IsLocalWirelessPlayerDisconnected_0202c578(LocalWireless_0202b2f0* wireless, int protagonistObjectIndex);
extern "C" void StartMenuCallback_ov011_02184a40(void* menu, int callbackIndex);

// USA: ConfirmDQVCPurchase_ov004_0215d534
extern "C" ARM int ConfirmDQVCPurchase_ov004_0215d534(void* menu) {
 enum { Enum_ov004_0215d534_620 = 0x26c };
    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x5b);
    if (cursorIndex < 0) return 0;

    LocalWireless_0202b2f0* wireless = ((LocalWireless_0202b2f0*)func_0202ae18());
    if (!IsLocalWirelessOn_0202b7d8((int*)wireless)) {
        func_ov004_0215c0c0(menu);
    } else {
        int entryIndex = ((Struct_ov004_0215d534*)FindMenuGrid_ov004_02156ed0(menu, 0x5b))->page_5c_ * 6 + cursorIndex;
        Struct_ov004_0215d534_2* entry = (Struct_ov004_0215d534_2*)GetDQVCEntry_ov004_021570a4(menu, (unsigned char)cursorIndex);

        if (IsNotLocalWirelessGuest_0202c508((LocalWireless_0202c508*)wireless)) {
            if (entry->remainingStock_4_0_ >= ((Struct_ov004_0215d534_3*)data_ov004_021707e0)->purchaseCount_11_) {
                func_ov004_0215c0c0(menu);
                func_ov017_021d3bbc(entryIndex, ((Struct_ov004_0215d534_3*)data_ov004_021707e0)->purchaseCount_11_, 1, 0);
            } else {
                QueueMenuScriptEntry_ov011_021848a0(menu, 0x2367);
            }
        } else if (!IsLocalWirelessPlayerDisconnected_0202c578(wireless, 0)) {
            char* var4 = (char*)GameState::GetInstance() + Enum_ov004_0215d534_620;
            *(unsigned short*)(var4 + 0x5d00 + 0xc) &= ~0xe000;
            func_ov017_021d3bbc(entryIndex, ((Struct_ov004_0215d534_3*)data_ov004_021707e0)->purchaseCount_11_, 3, 0);
            StartMenuCallback_ov011_02184a40(menu, 0x5c);
        } else {
            QueueMenuScriptEntry_ov011_021848a0(menu, 0x2369);
        }
    }
    return 0;
}

// USA: func_ov004_0215d670
extern "C" ARM int func_ov004_0215d670(void* arg0) {
 enum { Enum_ov004_0215d670_620 = 0x26c };
    char* var0 = (char*)GameState::GetInstance() + Enum_ov004_0215d670_620;
    void* var1 = func_0202ae18();
    unsigned short var2 = *(unsigned short*)(var0 + 0x5d00 + 0xc);
    int var3 = (unsigned int)(var2 << 16) >> 29;
    if (var3 == 1) {
        func_ov004_0215c0c0(arg0);
        return 0;
    }
    if (var3 == 2) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x2367);
        return 0;
    }
    if (!IsLocalWirelessPlayerDisconnected_0202c578((struct LocalWireless_0202b2f0*)var1, 0)) {
        return 1;
    }
    QueueMenuScriptEntry_ov011_021848a0(arg0, 0x2369);
    return 0;
}

// USA: func_ov004_0215d6f8
extern "C" ARM int func_ov004_0215d6f8(void* arg0) {
    void* var0 = data_ov004_021707e0;
    if (*(unsigned char*)((char*)var0 + 0x11) == 1) {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x236a);
    } else {
        QueueMenuScriptEntry_ov011_021848a0(arg0, 0x38a);
    }
    return 0;
}
extern "C" int func_02086c4c(unsigned char* arg0, int arg1, int arg2);
extern "C" short CountItemInBags_02086bf4(char* party, int itemId);

class Struct_ov004_0215d738 {
public:
    virtual void inline_ov004_0215d738(); virtual void inline_ov004_0215d738_2(); virtual void inline_ov004_0215d738_3(); virtual void inline_ov004_0215d738_4();
    virtual void inline_ov004_0215d738_5(); virtual void inline_ov004_0215d738_6(); virtual void inline_ov004_0215d738_7(); virtual void inline_ov004_0215d738_8();
    virtual void inline_ov004_0215d738_9(); virtual void inline_ov004_0215d738_10(); virtual void inline_ov004_0215d738_11(); virtual void inline_ov004_0215d738_12();
    virtual void inline_ov004_0215d738_13(); virtual void inline_ov004_0215d738_14(); virtual void inline_ov004_0215d738_15(); virtual void inline_ov004_0215d738_16();
    virtual void inline_ov004_0215d738_17(); virtual void inline_ov004_0215d738_18(); virtual void inline_ov004_0215d738_19(); virtual void inline_ov004_0215d738_20();
    virtual void inline_ov004_0215d738_21(); virtual void inline_ov004_0215d738_22(); virtual void inline_ov004_0215d738_23(); virtual void inline_ov004_0215d738_24();
    virtual void inline_ov004_0215d738_25(); virtual void inline_ov004_0215d738_26(); virtual void inline_ov004_0215d738_27(); virtual void inline_ov004_0215d738_28();
    virtual void inline_ov004_0215d738_29(); virtual void inline_ov004_0215d738_30(); virtual void inline_ov004_0215d738_31(); virtual void inline_ov004_0215d738_32();
    virtual void inline_ov004_0215d738_33(); virtual void inline_ov004_0215d738_34(); virtual void inline_ov004_0215d738_35(); virtual void inline_ov004_0215d738_36();
    virtual void inline_ov004_0215d738_37(); virtual void inline_ov004_0215d738_38(); virtual void inline_ov004_0215d738_39(); virtual void inline_ov004_0215d738_40();
    virtual void inline_ov004_0215d738_41(); virtual void inline_ov004_0215d738_42(); virtual void inline_ov004_0215d738_43(); virtual void inline_ov004_0215d738_44();
    virtual void inline_ov004_0215d738_45(); virtual void inline_ov004_0215d738_46(); virtual void inline_ov004_0215d738_47(); virtual void inline_ov004_0215d738_48();
    virtual void inline_ov004_0215d738_49(); virtual void inline_ov004_0215d738_50(); virtual void inline_ov004_0215d738_51(); virtual void inline_ov004_0215d738_52();
    virtual void inline_ov004_0215d738_53(); virtual void inline_ov004_0215d738_54();
    virtual void inline_ov004_0215d738_55(int arg0);
    virtual void inline_ov004_0215d738_56();
    virtual void inline_ov004_0215d738_57(int arg0);
};

struct Struct_ov004_0215d738_2 { void* unknown_0_; char unknown_4_[0x1c]; int pText_20_; };

struct Struct_ov004_0215d738_3 { char unknown_0_[0x32]; short memberSelection_32_[4]; short memberCount_3a_; };

struct Struct_ov004_0216fb80 { int unknown_0_[4]; };
extern const Struct_ov004_0216fb80 data_ov004_0216fb80;

// USA: ShowDQVCItemHeldCounts_ov004_0215d738
extern "C" ARM int ShowDQVCItemHeldCounts_ov004_0215d738(void* menu) {
    GameState* gameState = GameState::GetInstance();
    unsigned char* party = (unsigned char*)GetParty_02010828(gameState);
    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x5b);
    if (cursorIndex < 0) return 0;
    short* entry = (short*)GetDQVCEntry_ov004_021570a4(menu, cursorIndex & 0xff);
    if (!entry) return 0;
    void* itemTable = ((void*)FindMenuItemTable_ov004_02156fd4(menu, 5));
    if (!itemTable) return 0;
    if (!FindItemData_020dedd0((struct ItemTable_0201099c_10*)itemTable, *entry)) return 0;

    int memberIndices[4];
    *(Struct_ov004_0216fb80*)memberIndices = data_ov004_0216fb80;
    int memberCount;
    int i;
    Struct_ov004_0215d738_3* screen = (Struct_ov004_0215d738_3*)data_ov004_021707e0;
    memberCount = screen->memberCount_3a_;
    for (i = 0; i < memberCount; i++) {
        memberIndices[i] = screen->memberSelection_32_[i];
    }

    for (unsigned char j = 0; j < 5; j++) {
        int memberIndex = memberIndices[j];
        GameObject* member = gameState->GetPartyMemberByIndex(memberIndex);
        if (member) {
            Struct_ov004_0215d738_2* nameLabel = ((Struct_ov004_0215d738_2*)FindMenuTextLabel_ov004_02156f04(menu, j + 0x1df));
            if (!nameLabel) return 0;
            nameLabel->pText_20_ = *(int*)((char*)member + 0x134);
            memberIndex = memberIndices[j];
            ((Struct_ov004_0215d738*)nameLabel)->inline_ov004_0215d738_55(GetPartyMemberHPColor_020dcc98((signed char)memberIndex));
            int heldCount = func_02086c4c(party, memberIndex, *entry);
            if (heldCount == 0) {
                func_ov023_021f65d4(menu, j + 0x1e4, 8);
                func_ov023_021f65d4(menu, j + 0x1ee, 8);
                func_ov023_021f6600(menu, j + 0x1e9, 8);
            } else {
                func_ov023_021f6600(menu, j + 0x1e4, 8);
                func_ov023_021f6600(menu, j + 0x1ee, 8);
                func_ov023_021f65d4(menu, j + 0x1e9, 8);
                Struct_ov004_0215d738* heldCountNumber = ((Struct_ov004_0215d738*)FindMenuNumber_ov004_02156f38(menu, j + 0x1e4));
                if (heldCountNumber) heldCountNumber->inline_ov004_0215d738_57(heldCount);
            }
        } else if (j == memberCount) {
            func_ov023_021f6600(menu, j + 0x1df, 8);
            func_ov023_021f6600(menu, j + 0x1e4, 8);
            func_ov023_021f6600(menu, j + 0x1ee, 8);
            func_ov023_021f65d4(menu, j + 0x1e9, 8);
            int bagCount = CountItemInBags_02086bf4((char*)party, *entry);
            Struct_ov004_0215d738* bagCountNumber = ((Struct_ov004_0215d738*)FindMenuNumber_ov004_02156f38(menu, j + 0x1e4));
            if (bagCountNumber) bagCountNumber->inline_ov004_0215d738_57(bagCount);
        } else {
            func_ov023_021f65d4(menu, j + 0x1df, 8);
            func_ov023_021f65d4(menu, j + 0x1e4, 8);
            func_ov023_021f65d4(menu, j + 0x1ee, 8);
            func_ov023_021f65d4(menu, j + 0x1e9, 8);
        }
    }

    void* window = FindMenuWindow_ov004_02156f6c(menu, 0x1c);
    if (window) RedrawMenuWindow_ov023_021f809c(window, menu);
    return 0;
}
extern "C" void AddItemToBagThenHeldItems_0207cf30(void*, int, int, int);

// USA: PutPurchasedDQVCItemInBag_ov004_0215da0c
extern "C" ARM int PutPurchasedDQVCItemInBag_ov004_0215da0c(void* menu) {
    void* party = GetParty_02010828(GameState::GetInstance());
    int bagCount = CountItemInBags_02086bf4((char*)party, *(short*)(data_ov004_021707e0 + 0xe));

    unsigned char isDeliveryPending = data_ov004_021707e0[0x9d];
    if (!isDeliveryPending) return 0;

    int itemTable = FindMenuItemTable_ov004_02156fd4(menu, 5);
    if (itemTable) {
        unsigned char itemContext[0x38];
        ((SafeAllocator*)itemContext)->ResetAllocatorPointer();
        InitItemTable_020de824(itemContext + 0x14);
        ResetItemContext_0207cbe8((char*)itemContext);
        ResetItemContext_0207cbe8((char*)itemContext);

        *(int*)(itemContext + 0x2c) = itemTable;
        AddItemToBagThenHeldItems_0207cf30(itemContext, *(short*)(data_ov004_021707e0 + 0xe), data_ov004_021707e0[0x11], 1);

        DestroyItemContext_0207cc0c((char*)itemContext);
        data_ov004_021707e0[0x9d] = 0;
    }

    int newBagCount = bagCount + data_ov004_021707e0[0x11];
    if (newBagCount > 0x63) {
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x2385);
    } else {
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x38d);
    }
    func_ov023_021f65d4(menu, 2, 8);
    return 0;
}

struct Struct_ov004_0215db14 {
    char unknown_0_[0xe];
    short purchaseItemId_e_;
    char unknown_10_;
    unsigned char purchaseCount_11_;
    signed char buyerMemberIndex_12_;
    char unknown_13_[0x1f];
    short memberSelection_32_[4];
    short memberCount_3a_;
    char unknown1_3c_[0x61];
    unsigned char isDeliveryPending_9d_;
};
struct Struct_ov004_0216fb40 { int memberIndices_0_[4]; };
extern Struct_ov004_0216fb40 data_ov004_0216fb40;
struct Struct_ov004_0215db14_2 { SafeAllocator unknown_0_; char itemTable_14_[0x18]; int pItemTable_2c_; char unknown_30_[8]; };
struct Struct_ov004_0215db14_3 { char unknown_0_[0x130]; unsigned int* pStatus_130_; };
extern "C" int PutPurchasedDQVCItemInBag_ov004_0215da0c(void*);
extern "C" int CountHeldItems_02083960(PartyMemberData_0207d300*);
extern "C" short CountItemInBags_02086bf4(char*, int);
extern "C" void AddItemToPartyMember_0207ccf0(void*, int, int, int, int, int, int);

// USA: GivePurchasedDQVCItem_ov004_0215db14
extern "C" ARM int GivePurchasedDQVCItem_ov004_0215db14(void* menu) {
    GameState* gameState = GameState::GetInstance();
    if (!((Struct_ov004_0215db14*)data_ov004_021707e0)->isDeliveryPending_9d_) return 0;
    int cursorIndex = GetMenuGridCursorIndex_ov004_02156e2c(menu, 0x5f);
    if (cursorIndex < 0) return 0;
    GameObject* member;
    int freeSlotCount;
    int memberIndex;
    Struct_ov004_0216fb40 memberIndices;
    COPY_ARRAY(memberIndices.memberIndices_0_, data_ov004_0216fb40.memberIndices_0_);
    int memberCount;
    int i;
    Struct_ov004_0215db14* screen;
    screen = ((Struct_ov004_0215db14*)data_ov004_021707e0);
    memberCount = screen->memberCount_3a_;
    for (i = 0; i < memberCount; i++) memberIndices.memberIndices_0_[i] = screen->memberSelection_32_[i];
    if (memberCount == cursorIndex) {
        PutPurchasedDQVCItemInBag_ov004_0215da0c(menu);
        return 0;
    }
    memberIndex = memberIndices.memberIndices_0_[cursorIndex];
    screen->buyerMemberIndex_12_ = memberIndex;
    member = GetPartyMemberBaseByIndex_0200ff1c(gameState, ((Struct_ov004_0215db14*)data_ov004_021707e0)->buyerMemberIndex_12_);
    freeSlotCount = 0;
    if (member) {
        PartyMemberData_0207d300* memberData = ((PartyMemberData_0207d300*)func_02053c6c((unsigned char*)member));
        if (memberData) freeSlotCount = 8 - CountHeldItems_02083960(memberData);
    }
    int bagCount = CountItemInBags_02086bf4((char*)GetParty_02010828(gameState), ((Struct_ov004_0215db14*)data_ov004_021707e0)->purchaseItemId_e_);
    int itemTable = FindMenuItemTable_ov004_02156fd4(menu, 5);
    if (itemTable) {
        Struct_ov004_0215db14_2 itemContext;
        InitItemTable_020de824(itemContext.itemTable_14_);
        ResetItemContext_0207cbe8((char*)&itemContext);
        ResetItemContext_0207cbe8((char*)&itemContext);
        itemContext.pItemTable_2c_ = itemTable;
        AddItemToPartyMember_0207ccf0(&itemContext, ((Struct_ov004_0215db14*)data_ov004_021707e0)->purchaseItemId_e_, ((Struct_ov004_0215db14*)data_ov004_021707e0)->purchaseCount_11_, memberIndex, 1, 1, 0);
        DestroyItemContext_0207cc0c((char*)&itemContext);
        ((Struct_ov004_0215db14*)data_ov004_021707e0)->isDeliveryPending_9d_ = 0;
    }
    if (((Struct_ov004_0215db14*)data_ov004_021707e0)->purchaseCount_11_ > freeSlotCount && bagCount < 99) {
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x2383);
    } else if (((Struct_ov004_0215db14*)data_ov004_021707e0)->purchaseCount_11_ > freeSlotCount && bagCount >= 99) {
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x2386);
    } else if (member && (*((Struct_ov004_0215db14_3*)member)->pStatus_130_ & 1)) {
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x2387);
    } else {
        QueueMenuScriptEntry_ov011_021848a0(menu, 0x2382);
    }
    func_ov023_021f65d4(menu, 2, 8);
    return 0;
}
extern "C" int EquipPurchasedDQVCItem_ov004_02157a28(void* menu, int isForced);
struct Struct_ov004_0216fb20 { unsigned char unknown_0_[8]; };
extern Struct_ov004_0216fb20 data_ov004_0216fb20;
extern int data_ov004_0216fc1c[];
struct Entry { unsigned int unknown_0_; unsigned int unknown_4_; unsigned int unknown_8_0_ : 4; unsigned int unknown_8_4_ : 28; };
struct Struct_ov000_021540fc_2 { unsigned int unknown_0_0_ : 27; unsigned int unknown_3_3_ : 1; unsigned int unknown_3_4_ : 1;
              unsigned int unknown_3_5_ : 1;  unsigned int unknown_3_6_ : 2; };
struct Struct_ov000_0215b278 { unsigned int unknown_0_; Struct_ov000_021540fc_2 unknown_4_; };
struct Struct_ov004_0215dd3c { unsigned char unknown_0_0_ : 1; unsigned char unknown_0_1_ : 7; };

// USA: func_ov004_0215dd3c
extern "C" ARM int func_ov004_0215dd3c(void* arg0) {
    int var0 = ((int)GetSelectedDQVCMemberIndex_ov004_02157128(arg0));
    GameState* var1 = GameState::GetInstance();
    GameObject* var2 = GetPartyMemberBaseByIndex_0200ff1c(var1, var0);
    if (!var2) return 0;
    void* var3 = GetParty_02010828(var1);
    Struct_ov004_0216fb20 var4;
    var4 = data_ov004_0216fb20;
    unsigned char var5[2];
    for (unsigned char var6 = 0; var6 < 8; var6++) {
        unsigned char var7 = var4.unknown_0_[var6];
        if (var7 == 0xff) break;
        char* var8 = (char*)(*(unsigned char**)((char*)var2 + 0x150) + 0x194) + var7 * 0x20;
        if (var8) {
            char* var9 = *(char**)var8;
            if (var9) {
                if (!((Struct_ov000_0215b278*)var9)->unknown_4_.unknown_3_5_) {
                    int var10 = ((Struct_ov000_0215b278*)var9)->unknown_4_.unknown_3_3_ ? 1 : 0;
                    var5[1] = ((Struct_ov000_0215b278*)var9)->unknown_4_.unknown_3_4_ ? 1 : 0;
                    var5[0] = var10;
                    unsigned int var11 = ((Struct_ov004_0215dd3c*)(*(unsigned char**)((char*)var2 + 0x150) + 0x49c))->unknown_0_0_;
                    if (!var5[var11]) {
                        SetEquippedItem_02052d7c((Struct_02052d7c*)var2, data_ov004_0216fc1c[var6], (int)(-1));
                        if (var8) {
                            unsigned int var12 = ((Entry*)var8)->unknown_8_0_;
                            short var13 = *(short*)(var8 + 0x18);
                            AddEquipmentToBag_0207c378((EquipmentBag_020732cc*)((char*)var3 + 0x1d4), var13, 1, var12);
                        }
                    }
                }
            }
        }
    }
    return EquipPurchasedDQVCItem_ov004_02157a28(arg0, 1);
}

struct MusicManager_02109bf4_2;
extern "C" void QueueJingle_0209c830(MusicManager_02109bf4_2*, int);

// USA: func_ov004_0215de80
extern "C" ARM int func_ov004_0215de80(void) {
    QueueJingle_0209c830((MusicManager_02109bf4_2*)gMusicManager_02109bf4, 0x3d);
    return 0;
}
struct Struct_ov004_0215de9c;
extern "C" void SetMenuSpriteTouchRect_ov023_021fb25c(Struct_ov004_0215de9c* menuSprite, unsigned int touchOffsetX, unsigned int touchOffsetY, unsigned int touchWidth, int touchHeight);

struct Struct_ov004_0215de9c_2 { int unknown_0_; int unknown_4_; int unknown_8_; };

class Struct_ov004_0215de9c_3 {
public:
	virtual void inline_ov004_0215de9c(); virtual void inline_ov004_0215de9c_2(); virtual void inline_ov004_0215de9c_3(); virtual void inline_ov004_0215de9c_4();
	virtual void inline_ov004_0215de9c_5(); virtual void inline_ov004_0215de9c_6(); virtual void inline_ov004_0215de9c_7();
	virtual void inline_ov004_0215de9c_8(Struct_ov004_0215de9c_2* arg0);
};

// USA: func_ov004_0215de9c
extern "C" ARM int func_ov004_0215de9c(void* arg0) {
	GameState* var0 = GameState::GetInstance();
	void* var1 = GetMenuObjectList_ov011_021849c8(arg0);
	Struct_ov004_0215de9c_3* var2 = (Struct_ov004_0215de9c_3*)FindMenuObjectById_ov023_021f6880((void**)var1, 0x2be);
	if (!var2) return 0;
	if (func_ov023_021f6f10(var2) != 1) return 0;
	Struct_ov004_0215de9c_2 var3;
	var3.unknown_4_ = 0x5a000;
	var3.unknown_8_ = 0;
	switch (func_0200fb08((struct Struct_02000c9c_8*)var0)) {
	case 1:
		var3.unknown_0_ = 0x90000;
		var2->inline_ov004_0215de9c_8(&var3);
		SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var2, 0, 0, 0x2c, 0xc);
		break;
	case 2:
		var3.unknown_0_ = 0x90000;
		var2->inline_ov004_0215de9c_8(&var3);
		SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var2, 0, 0, 0x2c, 0xc);
		break;
	case 3:
		var3.unknown_0_ = 0x98000;
		var2->inline_ov004_0215de9c_8(&var3);
		SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var2, 0, 0, 0x20, 0xc);
		break;
	case 4:
		var3.unknown_0_ = 0x8c000;
		var2->inline_ov004_0215de9c_8(&var3);
		SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var2, 0, 0, 0x32, 0xc);
		break;
	case 5:
		var3.unknown_0_ = 0x8c000;
		var2->inline_ov004_0215de9c_8(&var3);
		SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var2, 0, 0, 0x32, 0xc);
		break;
	}
	void* var4 = FindMenuObjectById_ov023_021f6880((void**)var1, 0x2bf);
	if (!var4) return 0;
	if (func_ov023_021f6f10(var4) != 1) return 0;
	switch (func_0200fb08((struct Struct_02000c9c_8*)var0)) {
	case 1: SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var4, 0, 0, 0x2c, 0xc); break;
	case 2: SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var4, 0, 0, 0x2c, 0xc); break;
	case 3: SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var4, 0, 0, 0x24, 0xc); break;
	case 4: SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var4, 0, 0, 0x30, 0xc); break;
	case 5: SetMenuSpriteTouchRect_ov023_021fb25c((struct Struct_ov004_0215de9c*)var4, 0, 0, 0x30, 0xc); break;
	}
	return 0;
}

struct Struct_ov004_0215e148 { char unknown_0_[8]; unsigned int unknown_8_0_ : 4; };
extern "C" void AddItemToBagThenHeldItems_0207cf30(void* itemContext, int itemId, int count, int isOverflowToHeldItems);

#define MESSAGE_FLAG_OFFSET 0x9d

// USA: func_ov004_0215e148
extern "C" ARM int func_ov004_0215e148(void* arg0) {
    if (((char*)data_ov004_021707e0) != NULL && *(unsigned char*)(((char*)data_ov004_021707e0) + MESSAGE_FLAG_OFFSET) != 0) {
        GameState::GetInstance();
        int var0 = GetMenuGridCursorIndex_ov004_02156e2c(arg0, 0x5b);
        if (var0 < 0) return 0;
        void* var1 = GetDQVCEntry_ov004_021570a4(arg0, var0 & 0xff);
        if (!var1) return 0;
        struct ItemTable_0201099c_10* var2 = ((struct ItemTable_0201099c_10*)FindMenuItemTable_ov004_02156fd4(arg0, 5));
        if (!var2) return 0;
        struct Struct_ov004_0215e148* var3 = ((struct Struct_ov004_0215e148*)FindItemData_020dedd0(var2, *(short*)var1));
        if (!var3) return 0;

        char var4[0x38];
        ((SafeAllocator*)var4)->ResetAllocatorPointer();
        InitItemTable_020de824(var4 + 0x14);
        ResetItemContext_0207cbe8(var4);
        ResetItemContext_0207cbe8(var4);
        *(void**)(var4 + 0x2c) = var2;
        int var5 = var3->unknown_8_0_ <= 7;
        if (var5) {
            AddItemToEquipmentBag_0207d134((ItemContext_0207d134*)var4, (int)(*(short*)(((char*)data_ov004_021707e0) + 0xe)), *(signed char*)(((char*)data_ov004_021707e0) + 0x11));
        } else {
            AddItemToBagThenHeldItems_0207cf30(var4, *(short*)(((char*)data_ov004_021707e0) + 0xe), *(unsigned char*)(((char*)data_ov004_021707e0) + 0x11), 1);
        }
        DestroyItemContext_0207cc0c(var4);
    }
    return 0;
}

#undef MESSAGE_FLAG_OFFSET

