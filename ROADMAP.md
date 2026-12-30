# Roadmap: building the SO-101 robot arm

Last updated: 2026-12-28

**Now:** stage 1 of 6. **Goal:** an arm that picks up an object, around mid-April 2027.

Dates are targets at 4-6 hours a week, not deadlines. A stage is finished when its "Done when" is true, not when its date arrives.
To tick a box, change `[ ]` to `[x]`.

| Stage | Target | Buy | Status |
|---|---|---|---|
| 1. Electricity | Dec 24 - Jan 10 | Multimeter, small parts | **In progress** |
| 2. Motors and gears | Jan 11 - 31 | 1 motor, control board, 5V 4A supply | |
| 3. Joints and links | Feb 1 - 14 | Nothing | |
| 4. Movement math | Feb 15 - Mar 7 | Nothing | |
| 5. The real build | Mar 8 - Apr 4 | 5 more motors, printing | |
| 6. Make it useful | Apr 5 - 18 | Nothing | |

## Stage 1: Electricity

**On screen (Circuit Lab)**

- [x] Volts, amps, ohms and Ohm's law
- [x] Resistor and LED loop: predict, measure, compare
- [x] Series and parallel resistors
- [x] Ammeter goes in the loop, never across a power source
- [x] Watts and why parts burn
- [x] Fix Ex5 with a shared ground wire
- [x] Two AA batteries in series with a voltmeter, without a short circuit (Test 5)
- [x] Explain in my own words where the servo's 10V came from

**Real parts**

- [ ] Buy a multimeter (fuses on both current sockets)
- [ ] Buy small parts: breadboard, wires, resistors, LEDs, AA battery holder
- [ ] Measure a battery's voltage and a resistor's ohms
- [ ] Build the LED loop and compare its volts and amps with my prediction

**Notes**

- [ ] Answer the questions in `notes/01-inside-an-led.md`
- [ ] Write up the mistakes: ammeter across the resistor, ammeter across the supply, GND joined to +, batteries shorted

**Done when:** I can predict a real circuit's current, measure it safely, and explain any difference.

## Stage 2: Motors and gears

- [ ] Order 1 motor, the control board and the supply (early January, shipping can be slow)
- [ ] Learn torque, speed, gear ratios and stall current
- [ ] Before plugging in: check the supply's voltage and polarity with the multimeter
- [ ] Move the motor and read its position back
- [ ] Compare its current when it is free and when it is lifting something

**Done when:** one motor moves where I tell it to, and I can explain what the gears trade away.
**Then decide:** order the other five motors only if this one works.

## Stage 3: Joints and links

- [ ] Learn degrees of freedom and leverage
- [ ] Build a two-joint cardboard arm
- [ ] Work out why the shoulder motor works harder than the wrist motor

**Done when:** I can say how much a joint has to lift when the arm is stretched out.

## Stage 4: Movement math

- [ ] Joint angles to hand position, in Python
- [ ] Hand position to joint angles, in Python
- [ ] Test both on the cardboard arm with a ruler
- [ ] Take the makerspace's 3D printing training (book it in February)

**Done when:** I pick a point and the arm's hand lands near it.

## Stage 5: The real build

- [ ] Order the five other motors
- [ ] Print the frame
- [ ] Set up and test each motor before it goes in
- [ ] Assemble and test one joint at a time
- [ ] Calibrate the whole arm

**Done when:** all six motors move safely together.

## Stage 6: Make it useful

- [ ] Smooth out the movement
- [ ] Pick up an object 20 times and record the success rate
- [ ] Write the article, including the failures and where AI helped

**Done when:** I have a success rate out of 20 and know why the misses happened.
