#include "Graphics/Draw.h"
#include <globaldefs.h>
#include <NitroSDK/Matrix.h>
#include <NitroSDK/Graphics3D/RenderConfig.h>

extern "C" void func_02016d8c(void* arg0);
fix32_t fix32cos(int x);
fix32_t fix32sin(int x);
extern "C" void func_0208b548(int arg0, int arg1, int arg2, int arg3, int arg4, int arg5, int arg6, unsigned int arg7);
extern "C" ARM void func_0208b588(unsigned int arg0, unsigned int arg1, unsigned int arg2,
                                  unsigned int arg3, unsigned int arg4, unsigned int arg5);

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
    func_0208b548(0, 0, 1, 1, 0, 0, 0, 0);
    func_0208b588(0, 0, 3, 0, 0, 0);
    Draw::begin(1);
    Draw::colour(color);
    Draw::vertex(0x08000800, 0x00000800);
    Draw::vertex(0xf8000800, 0x00000800);
    Draw::vertex(0xf800f800, 0x00000800);
    Draw::vertex(0x0800f800, 0x00000800);
    Draw::vertex(0x08000800, 0x0000f800);
    Draw::vertex(0xf8000800, 0x0000f800);
    Draw::vertex(0xf800f800, 0x0000f800);
    Draw::vertex(0x0800f800, 0x0000f800);
    Draw::vertex(0x08000800, 0x00000800);
    Draw::vertex(0x08000800, 0x0000f800);
    Draw::vertex(0xf8000800, 0x0000f800);
    Draw::vertex(0xf8000800, 0x00000800);
    Draw::vertex(0x0800f800, 0x00000800);
    Draw::vertex(0x0800f800, 0x0000f800);
    Draw::vertex(0xf800f800, 0x0000f800);
    Draw::vertex(0xf800f800, 0x00000800);
    Draw::end();
}
