#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "World/LootableContainer.h"
#include "World/Zone3D.h"
#include "World/Zone3DTypes.h"
#include "NitroSDK/Matrix.h"

extern "C" void ResetGeometryEngine_020c52e8();
extern "C" void ResetMatrixStacks_020c5414();
extern "C" void WriteAndLoadViewMatrix_020c57d4(int, int, int, int, void*);
extern "C" void SetOrthographicProjection_020c5770(int, int, int, int, int, int, int, int, void*);
extern "C" int func_02015ef4(Zone3D*, int);
extern const Vector3fix gChestSpriteViewTarget_020e6e08;
extern const Vector3fix gChestSpriteViewUpVector_020e6e14;

// USA: func_020158cc
extern "C" ARM void func_020158cc(Zone3D* arg0) {
    if (LootableContainerManager::GetMainInstance() != NULL &&
        arg0->pUnknownStruct_8_ != NULL) {
        Vector3fix var0 = gChestSpriteViewTarget_020e6e08;
        Vector3fix var1 = {0};
        Vector3fix var2 = gChestSpriteViewUpVector_020e6e14;
        ResetGeometryEngine_020c52e8();
        ResetMatrixStacks_020c5414();
        Draw::mode(0);
        WriteAndLoadViewMatrix_020c57d4((int)&var1, (int)&var2, (int)&var0, 1, NULL);
        SetOrthographicProjection_020c5770(0, 0xc0000, 0, 0x100000,
            -0x400000, 0x400000, 0x400000, 1, NULL);
        Draw::mode(2);
        for (int var3 = 0; var3 < arg0->numChests_; ++var3)
            func_02015ef4(arg0, var3);
    }
}
