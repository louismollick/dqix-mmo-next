#include "Graphics/Draw.h"
#include <globaldefs.h>
#include <GameState/GameState.h>
#include <Graphics/Vector.h>
#include <NitroSDK/Graphics.h>
#include "Graphics/SPRSprite.h"

struct TouchArrow {
    SPRSprite sprites[4];
    unsigned char startX, startY, x, y, active;
};
static_assert(sizeof(SPRSprite) == 0x88);

struct Facing { char pad[0xae]; short angle; };

// Touch coordinates are bytes. Converting these integer pixels to fixed
// point is exact even at the last screen column.
extern "C" ARM int IsTouchDragged_020968d0(const TouchArrow* arrow, int* outDistance) {
    if (!arrow->active) return 0;
    const Vector3fix start = { arrow->startX << 12, arrow->startY << 12, 0 };
    const Vector3fix end = { arrow->x << 12, arrow->y << 12, 0 };
    const int distance = Vector3fix_Distance(&start, &end);
    if (outDistance) *outDistance = distance;
    return distance >= 0x8000;
}

extern "C" ARM void DrawTouchDragArrow_02096c38(TouchArrow* arrow, int startX, int startY, int endX, int endY) {
    int length;
    Vector3fix direction;
    if (IsTouchDragged_020968d0(arrow, &length)) {
        direction = { (endX - startX) * 4096, (endY - startY) * 4096, 0 };
    } else {
        if (!arrow->active) return;
        GameState* game = GameState::GetInstance();
        GameObject* protagonist = game ? game->GetProtagonist() : nullptr;
        if (!protagonist) return;
        const int facing = ((Facing*)protagonist)->angle;
        direction = { fix32sin(facing), 0, fix32cos(facing) };
        length = 0x8000;
    }
    Vector3fix_Normalize(&direction, &direction);
    Draw::push();
    Draw::translate(startX << 12, startY << 12, 0);
    Draw::push();
    Draw::translate(-0x8000, -0x8000, 0);
    arrow->sprites[0].DrawAnimatedNoRotation(1);
    Draw::pop(1);
    Draw::push();
    short angle = fix32ReduceAngle0To2Pi(-fix32_Atan2(direction.x, direction.y));
    SubmitModelCommand(0x19, RotationMatrixZ(angle).entries);
    Draw::push();
    Draw::translate(0, 0, 0x1000);
    Draw::push();
    int shaftScale = fix32_Divide(length - 0x5000, 0x8000);
    Draw::scale(0x800, shaftScale, 0x1000);
    arrow->sprites[1].DrawAnimatedWithRotation(1);
    Draw::pop(1);
    Draw::pop(1);
    Draw::push();
    Draw::translate(0, length, 0x3000);
    Draw::scale(0xc00, -0xc00, 0x1000);
    arrow->sprites[2].DrawAnimatedWithRotation(1);
    Draw::pop(1);
    Draw::pop(1);
    Draw::push();
    Draw::translate(-0x4000, -0x4000, 0x2000);
    arrow->sprites[3].DrawAnimatedNoRotation(1);
    Draw::pop(1);
    Draw::pop(1);
}
