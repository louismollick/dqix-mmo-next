#include <globaldefs.h>

extern "C" int CollectActionSideCombatantIndices_ov000_0218177c(void* battle, void* action, int isFromActor, int isSameSide, int* outIndices);

// USA: func_ov000_02181aa4
extern "C" ARM int func_ov000_02181aa4(void* battle, void* action, int* indices) {
    return CollectActionSideCombatantIndices_ov000_0218177c(battle, action, 0, 0, indices);
}
