#include <globaldefs.h>

extern "C" int CollectPartyCombatantIndices_ov000_0215e9fc(void* battle, short* indices, int maxCount, unsigned int filterFlags);

// USA: func_ov000_02181cbc
extern "C" ARM int func_ov000_02181cbc(void* battle, int action, int* indices) {
    short members[4];
    int count = CollectPartyCombatantIndices_ov000_0215e9fc(battle, members, 4, 0);
    for (int i = 0; i < count; i++) {
        indices[i] = members[i];
    }
    return count;
}
