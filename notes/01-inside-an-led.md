# Notes 1: from Ohm's law to the inside of an LED

Session: 2026-12-24 to 2026-12-25. Questions written with help from AI (Claude). Answers are mine.

**How to use this:** answer from memory first, in your own words, in one or two sentences.
Write "not sure" if you're stuck, then look it up. Small sketches on paper count too.

**The path:**
LED current -> what is known beforehand -> is it safe? -> why 2 V? -> the chip -> holes -> the full loop -> light and heat -> the robot arm

---

## 1. Finding the current in the LED circuit

*Start: I know Ohm's law, but this circuit has an LED in it.*

The circuit: 9 V battery, 470 Ω resistor and a red LED, all in series.

1. Which number was I missing, and roughly what is it for a red LED?

   >

2. How much voltage is left for the resistor? What is the current?

   >

3. Why is 9 / 470 the wrong calculation?

   >

*Next question: if I change the circuit, do all these numbers change?*

## 2. What is known, and what the circuit decides

4. Sort these into "known beforehand" or "decided by the circuit": battery voltage, current, resistance, LED voltage, resistor voltage.

   >

5. If I swap 470 Ω for 1000 Ω, what happens to the current? What happens to the LED's voltage, and by how much?

   >

6. A supply says "5 V 4 A". Does it always push out 4 A? What does the 4 A mean?

   >

*Next question: how do I use this to avoid a bang?*

## 3. Checking a circuit before turning it on

7. Which two numbers do I look for in an LED's datasheet?

   >

8. What is the "worst case" check, and why does it make a slightly wrong 2 V guess safe?

   >

9. Why does a wire straight from + to − cause a bang?

   >

*Next question: why is the LED about 2 V in the first place?*

## 4. Why a red LED takes about 2 V

10. Which part of the LED sets the voltage? Name two parts that don't.

    >

11. What is the band gap, in my own words?

    >

12. Why does a blue LED need more volts than a red one?

    >

*Next question: what does that part look like up close?*

## 5. Inside the chip

13. Sketch the three main layers in order. What does each one have or do?

    >

14. What do P and N stand for, and what do they describe?

    >

15. What is a hole? Explain it with the row of seats.

    >

16. When an electron steps sideways into a hole in the P layer, what happens to its old spot?

    >

17. When a free electron drops into a hole in the orange layer, is a new hole left behind? Why is this different from question 16?

    >

*Next question: why don't the electrons and holes run out?*

## 6. The full loop

18. List the parts an electron passes through, from battery − back to battery +.

    >

19. What does the battery do at each end to keep things going?

    >

20. Which way do electrons move, and which way do diagrams show the current?

    >

*Next question: if the electrons aren't used up, what is?*

## 7. Energy, light and heat

21. Where does the electrons' energy come from, and what does it turn into?

    >

22. What is heat, at the scale of atoms?

    >

23. What is Joule's law? What happens to the heat if the current doubles?

    >

24. In the 470 Ω circuit, find the power for the battery, the resistor and the LED. Do they balance?

    >

*Next question: why does any of this matter for the arm?*

## 8. Back to the robot arm

25. The six motors are wired in parallel. What is the same for each motor, and what adds up?

    >

26. When a motor works hard, its current rises. Why can its wires heat up so quickly?

    >

---

## What I got wrong, or half right

For each one, write what is actually true and what changed my mind.

- I wrote that in parallel the **current** stays the same.

  >

- I thought doubling the current would **double** the heat.

  >

- I called watts "watts per second".

  >

- I thought the LED's voltage would shift like a resistor's when parts are added.

  >

## Predictions to test in Circuit Lab

| Test | I expect | What happened |
|---|---|---|
| Swap 470 Ω for 1000 Ω: current and LED volts | | |
| Turn the LED around (keep the resistor in) | | |
| Move the resistor to the other side of the LED | | |
| Two red LEDs in series with 470 Ω on 9 V | | |

## What I still want to know

-
-
