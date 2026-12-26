#include <globaldefs.h>
enum { Enum_ov003_02175cb0_4154 = 0x103a };
enum { Enum_ov003_02175cb0_4175 = 0x104f };
enum { Enum_ov003_02175cb0_2164 = 0x874 };
enum { Enum_ov003_02175cb0_4156 = 0x103c };

#include "GameState/GameState.h"
#include "Memory/SafeAllocator.h"

struct ItemTable_0201099c_10;
struct ItemData_0201099c_9 {
    char unknown_0_[8];
    unsigned int category_8_0_ : 4;
};

extern "C" int GetItemDataId_020de56c(void* itemData);
extern "C" struct ItemData_0201099c_9* FindItemData_020dedd0(struct ItemTable_0201099c_10* itemTable, int itemId);
extern "C" void* GetParty_02010828(GameState* gameState);
extern "C" void InitItemTable_020de824(void* itemTable);
extern "C" void ResetItemContext_0207cbe8(char* itemContext);
extern "C" void DestroyItemContext_0207cc0c(char* itemContext);
extern "C" void AddItemToEquipmentBag_0207d134(void* itemContext, int itemId, int count);
extern "C" void AddItemToBagThenHeldItems_0207cf30(void* itemContext, int itemId, int count, int isOverflowToHeldItems);

// USA: func_ov003_02175cb0
extern "C" ARM int func_ov003_02175cb0(char* arg0, int arg1) {
    *(unsigned char*)(arg0 + Enum_ov003_02175cb0_4175) = 0;
    struct ItemData_0201099c_9* var0 =
        FindItemData_020dedd0((struct ItemTable_0201099c_10*)(arg0 + Enum_ov003_02175cb0_2164), *(short*)(arg0 + Enum_ov003_02175cb0_4154));
    if (var0 == NULL) {
        return 0;
    }

    GetParty_02010828(GameState::GetInstance());

    char var1[0x38];
    ((SafeAllocator*)var1)->ResetAllocatorPointer();
    InitItemTable_020de824(var1 + 0x14);
    ResetItemContext_0207cbe8(var1);
    ResetItemContext_0207cbe8(var1);
    *(void**)(var1 + 0x2c) = arg0 + Enum_ov003_02175cb0_2164;
    int var2 = var0->category_8_0_ <= 7;
    if (var2) {
        AddItemToEquipmentBag_0207d134(var1, GetItemDataId_020de56c(var0), *(signed char*)(arg0 + Enum_ov003_02175cb0_4156));
    } else {
        AddItemToBagThenHeldItems_0207cf30(var1, GetItemDataId_020de56c(var0), *(unsigned char*)(arg0 + Enum_ov003_02175cb0_4156), arg1);
    }
    DestroyItemContext_0207cc0c(var1);
    return 0;
}
