/**
 * ActionFlow - Powerful workflow engine for MockPlayer
 * Supports sequential steps, branching, loops, and nested flows
 */

export type StepFunction<T> = (ctx: T) => Promise<T> | T;
export type ConditionFunction<T> = (ctx: T) => Promise<boolean> | boolean;

/**
 * ActionFlow class
 * Chainable workflow with branching and nesting capabilities
 */
export class ActionFlow<T = any> {
  private steps: Array<(ctx: T) => Promise<T>> = [];
  private errorHandler?: (error: Error, ctx: T) => Promise<T> | T;

  /**
   * Add a step to the flow
   * @param action - Function that receives context and returns updated context
   */
  step(action: StepFunction<T>): this {
    this.steps.push(async (ctx) => {
      try {
        return await action(ctx);
      } catch (error) {
        if (this.errorHandler) {
          return await this.errorHandler(error as Error, ctx);
        }
        throw error;
      }
    });
    return this;
  }

  /**
   * Log a message (useful for debugging)
   * @param message - Message to log or function that generates message from context
   */
  log(message: string | ((ctx: T) => string)): this {
    this.steps.push(async (ctx) => {
      const msg = typeof message === "function" ? message(ctx) : message;
      console.log(`📋 ${msg}`);
      return ctx;
    });
    return this;
  }

  /**
   * Wait for a duration
   * @param ms - Milliseconds to wait
   */
  delay(ms: number): this {
    this.steps.push(async (ctx) => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      return ctx;
    });
    return this;
  }

  /**
   * Conditional branching
   * @param condition - Function that returns true/false
   * @param trueBranch - Flow to execute if condition is true
   * @param falseBranch - Optional flow to execute if condition is false
   */
  branch(
    condition: ConditionFunction<T>,
    trueBranch: ActionFlow<T>,
    falseBranch?: ActionFlow<T>
  ): this {
    this.steps.push(async (ctx) => {
      const result = await condition(ctx);
      if (result) {
        console.log("  ↳ Taking TRUE branch");
        return await trueBranch.execute(ctx);
      } else if (falseBranch) {
        console.log("  ↳ Taking FALSE branch");
        return await falseBranch.execute(ctx);
      }
      console.log("  ↳ No branch taken");
      return ctx;
    });
    return this;
  }

  /**
   * Switch-case branching (multiple conditions)
   * @param cases - Array of [condition, flow] pairs
   * @param defaultFlow - Optional default flow if no condition matches
   */
  switch(
    cases: Array<[ConditionFunction<T>, ActionFlow<T>]>,
    defaultFlow?: ActionFlow<T>
  ): this {
    this.steps.push(async (ctx) => {
      for (const [condition, flow] of cases) {
        const result = await condition(ctx);
        if (result) {
          console.log("  ↳ Switch case matched");
          return await flow.execute(ctx);
        }
      }
      if (defaultFlow) {
        console.log("  ↳ Taking default case");
        return await defaultFlow.execute(ctx);
      }
      console.log("  ↳ No switch case matched");
      return ctx;
    });
    return this;
  }

  /**
   * Repeat a flow multiple times
   * @param times - Number of times to repeat
   * @param flow - Flow to repeat
   */
  repeat(times: number, flow: ActionFlow<T>): this {
    this.steps.push(async (ctx) => {
      console.log(`  ↳ Repeating ${times} times`);
      for (let i = 0; i < times; i++) {
        console.log(`    [${i + 1}/${times}]`);
        ctx = await flow.execute(ctx);
      }
      return ctx;
    });
    return this;
  }

  /**
   * Loop while condition is true
   * @param condition - Loop continues while this returns true
   * @param flow - Flow to execute in each iteration
   * @param maxIterations - Safety limit (default: 100)
   */
  while(
    condition: ConditionFunction<T>,
    flow: ActionFlow<T>,
    maxIterations: number = 100
  ): this {
    this.steps.push(async (ctx) => {
      let iterations = 0;
      console.log("  ↳ Starting while loop");
      while (await condition(ctx)) {
        if (iterations >= maxIterations) {
          console.warn(`  ⚠️  Max iterations (${maxIterations}) reached`);
          break;
        }
        console.log(`    [Iteration ${iterations + 1}]`);
        ctx = await flow.execute(ctx);
        iterations++;
      }
      console.log(`  ↳ Loop completed (${iterations} iterations)`);
      return ctx;
    });
    return this;
  }

  /**
   * Wait for a condition to become true
   * @param condition - Condition to wait for
   * @param checkInterval - How often to check (ms, default: 1000)
   * @param timeout - Max wait time (ms, default: 30000)
   */
  waitFor(
    condition: ConditionFunction<T>,
    checkInterval: number = 1000,
    timeout: number = 30000
  ): this {
    this.steps.push(async (ctx) => {
      const startTime = Date.now();
      console.log("  ↳ Waiting for condition...");

      while (true) {
        if (await condition(ctx)) {
          console.log("  ✓ Condition met!");
          return ctx;
        }

        if (Date.now() - startTime > timeout) {
          throw new Error(`Timeout waiting for condition (${timeout}ms)`);
        }

        await new Promise((resolve) => setTimeout(resolve, checkInterval));
      }
    });
    return this;
  }

  /**
   * Set error handler for this flow
   * @param handler - Function to handle errors
   */
  onError(handler: (error: Error, ctx: T) => Promise<T> | T): this {
    this.errorHandler = handler;
    return this;
  }

  /**
   * Execute the flow
   * @param initialCtx - Initial context
   * @returns Final context after all steps
   */
  async execute(initialCtx: T): Promise<T> {
    let ctx = initialCtx;
    for (const step of this.steps) {
      ctx = await step(ctx);
    }
    return ctx;
  }

  /**
   * Clone this flow (useful for creating variations)
   */
  clone(): ActionFlow<T> {
    const cloned = new ActionFlow<T>();
    cloned.steps = [...this.steps];
    cloned.errorHandler = this.errorHandler;
    return cloned;
  }
}

/**
 * Helper function to create a new flow
 */
export function flow<T = any>(): ActionFlow<T> {
  return new ActionFlow<T>();
}
