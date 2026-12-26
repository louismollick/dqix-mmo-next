#include <globaldefs.h>

extern "C" int CollectAllEnemyCombatantIndices_ov000_0215ec1c(void* battle, short* indices, int maxCount);

// USA: func_ov000_02181d04
extern "C" ARM int func_ov000_02181d04(void* battle, int action, int* indices) {
    short members[12];
    int count = CollectAllEnemyCombatantIndices_ov000_0215ec1c(battle, members, 12);
    for (int i = 0; i < count; i++) {
        indices[i] = members[i];
    }
    return count;
}
