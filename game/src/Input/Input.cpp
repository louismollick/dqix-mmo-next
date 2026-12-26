#include "Input/Input.h"
#include "host.h"
#include "NitroSDK/Input.h"
#include "Resource/Brightness.h"
#include <std_library_functions.h>



static unsigned short heldButtons;
static unsigned int touchSeed;

extern "C"
{
    // calculates a square root, but not sure if this is libc sqrt?
    // could it be a compiler intrinsic (it's between other compiler intrinsics)?
    double func_0200b454(double);

    void* func_0205ec34();
    // set flag in some big flag mask
    void SetFlag_0206df6c(void*, void*, int, bool);
    // get signed brightness
    int ReadBrightnessRegister_020c39c8(volatile unsigned short*);

}

extern TouchInput* data_020fb3cc;

void KeyManager::Initialize()
{
    unknown_4_ = 1;
    unknown_6_ = 2;
    unknown_8_ = 3;
    unknown_a_ = 4;
    unknown_c_ = 5;
    unknown_e_ = 6;
    unknown_10_ = 7;
    unknown_12_ = 0;
    unknown_14_ = 1000;
    receivingInput_ = true;
    keyRepeatCountdown_ = 0;
}

KeyManager::KeyManager()
{
}

void KeyManager::RefreshKeys()
{
    if (!receivingInput_ || abs(ReadBrightnessRegister_020c39c8(&REG_MASTER_BRIGHT_SUB)) +
        abs(ReadBrightnessRegister_020c39c8(&REG_MASTER_BRIGHT)) >= 0x20)
    {
        previousKeys_ = 0;
        currentKeys_ = 0;
    }
    else
    {
        previousKeys_ = currentKeys_;
        currentKeys_ = ComputeCurrentKeys();
        if (currentKeys_ != 0)
        {
            void* flagManager = func_0205ec34();
            SetFlag_0206df6c(flagManager, (unsigned char*)flagManager + 0x8c, 0x113e, true);
        }
    }
}

unsigned short ComputeCurrentKeys()
{
    return heldButtons;
}

KeyManager::~KeyManager()
{
}

bool KeyManager::IsLeftHeld() const 
{
    return currentKeys_ & KEY_LEFT;
}

bool KeyManager::IsRightHeld() const
{
    return currentKeys_ & KEY_RIGHT;
}

bool KeyManager::IsUpHeld() const   
{
    return currentKeys_ & KEY_UP;
}

bool KeyManager::IsDownHeld() const 
{
    return currentKeys_ & KEY_DOWN;
}

bool KeyManager::IsAHeld() const
{
    return currentKeys_ & KEY_A;
}

bool KeyManager::IsBHeld() const
{
    return currentKeys_ & KEY_B;
}

bool KeyManager::IsXHeld() const
{
    return currentKeys_ & KEY_X;
}

bool KeyManager::IsYHeld() const
{
    return currentKeys_ & KEY_Y;
}

bool KeyManager::TestKeysHeld(unsigned short mask) const
{
    if (currentKeys_ & mask)
        return true;
    return false;
}

bool KeyManager::TestKeysPressed(unsigned short mask) const
{
    if ((currentKeys_ & mask) && !(previousKeys_ & mask))
        return true;
    return false;
}

bool KeyManager::TestKeysReleased(unsigned short mask) const
{
    if (!(currentKeys_ & mask) && (previousKeys_ & mask))
        return true;
    return false;
}

bool KeyManager::TestKeyRepeat(unsigned short mask)
{
    if (TestKeysHeld(mask))
    {
        unsigned int countdown = keyRepeatCountdown_;
        if (countdown == 0)
        {
            if (TestKeysPressed(mask))
            {
                keyRepeatCountdown_ = 8;
                return true;
            }
            else
            {
                keyRepeatCountdown_ = 0;
                return true;
            }
        }
        keyRepeatCountdown_ = countdown - 1;
    }
    else if (!TestKeysHeld(~KEY_START))
    {
        keyRepeatCountdown_ = 0;
    }
    return false;
}

void KeyManager::CancelCurrentKeyRepeat()
{
    keyRepeatCountdown_ = -1;
}

void KeyManager::Clear()
{
    currentKeys_ = previousKeys_ = 0;
}

void KeyManager::SetInputEnabled(bool enabled)
{
    receivingInput_ = enabled;
}

TouchInput::TouchInput()
{
}

TouchInput::~TouchInput()
{
}

bool TouchInput::RefreshState()
{
    if (!enabled_)
    {
        InternalClearCurrentInput();
        return false;
    }

    int subBrightness = ReadBrightnessRegister_020c39c8(&REG_MASTER_BRIGHT_SUB);
    int mainBrightness = ReadBrightnessRegister_020c39c8(&REG_MASTER_BRIGHT);

    if (abs(mainBrightness) + abs(subBrightness) >= 0x20)
        Pause();
    else if (paused_)
        Unpause();

    if (currentReading_.isHeld) // check the stale reading
    {
        pressed_ = false;
        prevX_ = currentReading_.x;
        prevY_ = currentReading_.y;
        if (!UpdateCurrentReading())
            return false;
        heldLastFrame_ = heldThisFrame_;
        if (!currentReading_.isHeld)
        {
            released_ = true;
            heldThisFrame_ = false;
        }
        else
            heldThisFrame_ = true;
        ComputeMoveFlags();
        repeatFired_ = TestTouchRepeat();
        return currentReading_.isHeld;
    }
    else
    {
        prevX_ = currentReading_.x;
        prevY_ = currentReading_.y;
        heldLastFrame_ = heldThisFrame_;
        heldThisFrame_ = true;
        released_ = false;
        if (!UpdateCurrentReading())
            return false;
        ComputeMoveFlags();
        if (currentReading_.isHeld)
        {
            pressed_ = true;
            if (savedPressX_ >= 0 || savedPressY_ >= 0)
            {
                pressX_ = savedPressX_;
                pressY_ = savedPressY_;
            }
            else
                GetTouchPoint(&pressX_, &pressY_);
            heldThisFrame_ = true;
        }
        else
        {
            prevX_ = currentReading_.x;
            prevY_ = currentReading_.y;
            heldThisFrame_ = false;
        }

        if (!isSavedPressPointValid_)
            savedPressX_ = savedPressY_ = -1;
        savedIsRepeatValid_ = false;
        repeatFired_ = TestTouchRepeat();
        return currentReading_.isHeld;
    }
}

bool TouchInput::TestPressInRectangle(int x, int y, int w, int h) const
{
    int pointX = pressX_;
    int pointY = pressY_;
    if (pointX < x)
        return false;
    if (pointX > x + w)
        return false;
    if (pointY < y)
        return false;
    if (pointY > y + h)
        return false;
    return true;
}

bool TouchInput::TestHoldInRectangle(int x, int y, int w, int h) const
{
    unsigned short pointX = currentReading_.x;
    unsigned short pointY = currentReading_.y;
    if (pointX < x)
        return false;
    if (pointX > x + w)
        return false;
    if (pointY < y)
        return false;
    if (pointY > y + h)
        return false;
    return true;
}

void TouchInput::ClearMoveFlags()
{
    movedDown_ = false;
    movedRight_ = false;
    movedLeft_ = false;
    movedUp_ = false;
}

int TouchInput::GetMovementLength() const
{
    int dx = prevX_ - currentReading_.x;
    int dy = prevY_ - currentReading_.y;
    return func_0200b454(dx * dx + dy * dy);
}

void TouchInput::ComputeMoveFlags() 
{
    ClearMoveFlags();
    if (prevX_ < currentReading_.x)
        movedRight_ = true;
    if (prevX_ > currentReading_.x)
        movedLeft_ = true;
    if (prevY_ < currentReading_.y)
        movedDown_ = true;
    if (prevY_ > currentReading_.y)
        movedUp_ = true;
}

void TouchInput::Initialize()
{
    data_020fb3cc = this;
    InternalClearCurrentInput();
    enabled_ = true;
    Unpause();
    paused_ = 0;
    savedTimeHeld_ = 0;
    savedPressX_ = -1;
    savedPressY_ = -1;
    isSavedPressPointValid_ = false;
    pressX_ = -1;
    pressY_ = -1;
}

void TouchInput::InternalClearCurrentInput()
{
    pressX_ = pressY_ = -1;
    ClearMoveFlags();
    timeSinceLastTouch_ = 0;
    timeHeld_ = 0;
    prevTimeHeld_ = 0;
    resetStillTimerOnMove_ = false;
    repeatTimer_ = 0;
    heldThisFrame_ = false;
    isRepeatValid_ = false;
}

void TouchInput::Pause()
{
    savedIsRepeatValid_ = isRepeatValid_;
    savedTimeHeld_ = timeHeld_;
    if (pressX_ >= 0)
        savedPressX_ = pressX_;
    if (pressY_ >= 0)
        savedPressY_ = pressY_;
    gHost.isTouchSampled = false;
    InternalClearCurrentInput();
    paused_ = true;
}

void TouchInput::Unpause()
{
    isSavedPressPointValid_ = true;
    InternalClearCurrentInput();
    sampleIndex_ = 0;
    for (auto& sample : sampleBuffer_) sample.x = sample.y = sample.isHeld = 0;
    gHost.isTouchSampled = true;
    paused_ = false;
    isRepeatValid_ = savedIsRepeatValid_;
    timeHeld_ = savedTimeHeld_;

    if (savedPressX_ >= 0)
        pressX_ = savedPressX_;
    if (savedPressY_ >= 0)
        pressY_ = savedPressY_;
}

bool TouchInput::UpdateCurrentReading()
{
    currentReading_ = sampleBuffer_[sampleIndex_];
    if (!isRepeatValid_)
    {
        if (currentReading_.isHeld)
            return false;
        isRepeatValid_ = true;
    }

    if (currentReading_.isHeld && currentReading_.missingCoordFlags == 0)
    {
        timeHeld_++;
        timeSinceLastTouch_ = 0;
        if (resetStillTimerOnMove_ && GetMovementLength() > 1)
            timeHeldStill_ = 0;
        else if (GetMovementLength() < 1)
            timeHeldStill_++;
    }
    else
    {
        currentReading_.isHeld = false;
        if (timeHeld_ != 0)
            prevTimeHeld_ = timeHeld_;
        timeHeld_ = 0;
        timeSinceLastTouch_++;
    }

    return true;
}

void TouchInput::GetTouchPoint(int* outX, int* outY) const 
{
    if (currentReading_.isHeld)
    {
        *outX = currentReading_.x;
        *outY = currentReading_.y;
    }
    else
    {
        *outX = prevX_;
        *outY = prevY_;
    }
}

bool TouchInput::IsPressed() const
{
    if (heldThisFrame_ && !heldLastFrame_)
        return true;
    return false;
}

bool TouchInput::TestTouchRepeat()
{
    bool validHold = false;
    if (isRepeatValid_ && currentReading_.isHeld)
        validHold = true;

    if (validHold)
    {
        if (repeatTimer_ == 0)
        {
            if (IsPressed())
            {
                repeatTimer_ = 12;
                return true;
            }
            else
            {
                repeatTimer_ = 2;
                return true;
            }
        }
        repeatTimer_--;
    }
    else if (!isRepeatValid_ || !currentReading_.isHeld)
        repeatTimer_ = 0;

    return false;
}

bool TouchInput::IsTouchPointAtEdge() const
{
    int x, y;
    GetTouchPoint(&x, &y);
    if (x < 2)
        return true;
    if (x > 253)
        return true;
    if (y < 2)
        return true;
    if (y > 189)
        return true;
    return false;
}

void TouchInput::SetInputEnabled(bool enabled)
{
    enabled_ = enabled;
}

void TouchInput::ClearCurrentInput()
{
    InternalClearCurrentInput();
}

// Browser coordinates are already in pixels. Preserve the most recent
// sample during fades, including the release before a held tap can repeat.
void ReadInput()
{
    heldButtons = gInput.buttons & 0x2fff;
    PassSoundAlarms();
    if (!gHost.isTouchSampled) return;
    auto& touch = *data_020fb3cc;
    touch.sampleIndex_ = (touch.sampleIndex_ + 1) % 4;
    auto& sample = touch.sampleBuffer_[touch.sampleIndex_];
    sample.x = gInput.touchX;
    sample.y = gInput.touchY;
    sample.isHeld = gInput.isTouched;
    sample.missingCoordFlags = gInput.isTouched ? 0 : 3;
    touch.isSavedPressPointValid_ = false;

    // The seed uses the last sample, including through a fade. Its two
    // 16-bit halves appear in the opposite order in the seed.
    unsigned raw = gInput.isTouched ? (sample.x * 16) | (0x200 + sample.y * 16) << 12 | 1 << 24 : 3 << 25;
    touchSeed = (raw << 16) | (raw >> 16);
}

unsigned int TouchSeed() { return touchSeed; }
