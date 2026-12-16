package ru.tablebook.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.view.View;

public class ScanGuide extends View {
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF frame = new RectF();
    private final float dp = getResources().getDisplayMetrics().density;
    private float focusX, focusY;
    private boolean focusing;
    private final Runnable clear = () -> { focusing = false; invalidate(); };

    public ScanGuide(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    boolean containsCenter(android.graphics.Rect bounds) {
        return bounds != null && frame.contains(bounds.exactCenterX(), bounds.exactCenterY());
    }

    void mark(float x, float y) {
        focusX = x;
        focusY = y;
        focusing = true;
        invalidate();
        removeCallbacks(clear);
        postDelayed(clear, 950);
    }

    @Override protected void onDraw(Canvas canvas) {
        float w = getWidth(), h = getHeight();
        float halfHeight = Math.min(w * .26f, h * .38f);
        frame.set(.06f * w, h / 2 - halfHeight, .94f * w, h / 2 + halfHeight);
        pen.setStyle(Paint.Style.FILL);
        pen.setColor(0x73081824);
        canvas.drawRect(0, 0, w, frame.top, pen);
        canvas.drawRect(0, frame.bottom, w, h, pen);
        canvas.drawRect(0, frame.top, frame.left, frame.bottom, pen);
        canvas.drawRect(frame.right, frame.top, w, frame.bottom, pen);
        pen.setStyle(Paint.Style.STROKE);
        pen.setStrokeWidth(2 * dp);
        pen.setColor(0xfffff1d7);
        canvas.drawRect(frame, pen);
        if (focusing) {
            pen.setColor(0xffffcf73);
            canvas.drawCircle(focusX, focusY, 25 * dp, pen);
        }
    }
}
