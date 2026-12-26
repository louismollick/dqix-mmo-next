#include "Graphics/Draw.h"
#include <globaldefs.h>
#include <NitroSDK/Matrix.h>
#include <NitroSDK/Graphics3D/RenderConfig.h>

extern "C" void func_02016d8c(void* arg0);
fix32_t fix32cos(int x);
fix32_t fix32sin(int x);

// USA: DrawBoxSides_0208b610
extern "C" ARM void DrawBoxSides_0208b610(Vector3fix position, unsigned short color, int width, int height, int depth, short rotationY) {
    Nitro3DRenderConfig::SetObjectPosition(&position);
    fix32_t cosine = fix32cos(rotationY);
    fix32_t sine = fix32sin(rotationY);
    Matrix3x3 rotationMatrix;
    Mat3x3_WriteRotationY(&rotationMatrix, sine, cosine);
    func_02016d8c(&rotationMatrix);
    Vector3fix scale;
    scale.x = width;
    scale.y = height;
    scale.z = depth;
    Nitro3DRenderConfig::SetObjectScale(&scale);
    Nitro3DRenderConfig::SubmitToFifo();
    const int h = 2048;
    const int sides[] = { h, -h };
    for (int z : sides)
        Draw::solid(0xc0, color, {h,h,z}, {h,-h,z}, {-h,-h,z}, {-h,h,z});
    for (int x : sides)
        Draw::solid(0xc0, color, {x,h,h}, {x,h,-h}, {x,-h,-h}, {x,-h,h});
}
