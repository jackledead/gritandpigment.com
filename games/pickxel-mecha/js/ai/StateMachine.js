/**
 * State Machine Core
 * Manages state transitions and updates for AI entities
 */

class StateMachine {
    constructor(initialState = null) {
        this.currentState = initialState;
        this.previousState = null;
        this.states = new Map();
        this.initialState = initialState;
    }

    /**
     * Register a state with the state machine
     * @param {string} name - State identifier
     * @param {Object} state - State object with enter(), exit(), update() methods
     */
    registerState(name, state) {
        this.states.set(name, state);
    }

    /**
     * Change to a new state
     * @param {string} stateName - Name of the state to transition to
     * @param {Object} context - Context object passed to state methods
     */
    changeState(stateName, context = {}) {
        if (this.currentState && this.currentState.name === stateName) {
            return; // Already in this state
        }

        const newState = this.states.get(stateName);
        if (!newState) {
            console.warn(`State '${stateName}' not found in state machine`);
            return;
        }

        // Exit current state
        if (this.currentState && this.currentState.exit) {
            this.currentState.exit(context);
        }

        // Set previous state
        this.previousState = this.currentState;

        // Enter new state
        this.currentState = newState;
        if (this.currentState.enter) {
            this.currentState.enter(context);
        }
    }

    /**
     * Update the current state
     * @param {Object} context - Context object passed to state update method
     */
    update(context = {}) {
        if (this.currentState && this.currentState.update) {
            this.currentState.update(context);
        }
    }

    /**
     * Get the current state name
     * @returns {string|null}
     */
    getCurrentStateName() {
        return this.currentState ? this.currentState.name : null;
    }

    /**
     * Check if currently in a specific state
     * @param {string} stateName
     * @returns {boolean}
     */
    isInState(stateName) {
        return this.currentState && this.currentState.name === stateName;
    }

    /**
     * Revert to the previous state
     * @param {Object} context - Context object passed to state methods
     */
    revertToPreviousState(context = {}) {
        if (this.previousState) {
            this.changeState(this.previousState.name, context);
        }
    }

    /**
     * Set the initial state without immediately entering it
     * This allows for lazy initialization to prevent early access issues
     * @param {string} stateName - Name of the initial state
     */
    setInitialState(stateName) {
        this.initialState = stateName;
    }

    /**
     * Initialize the state machine with the initial state
     * Call this after the entity is fully added to the game world
     * @param {Object} context - Context object passed to state methods
     */
    initialize(context = {}) {
        if (this.initialState && !this.currentState) {
            this.changeState(this.initialState, context);
        }
    }
}

/**
 * Base State Interface
 * All states should extend this class or implement these methods
 */
class BaseState {
    constructor(name) {
        this.name = name;
    }

    /**
     * Called when entering this state
     * @param {Object} context - Context object
     */
    enter(context) {
        // Override in subclasses
    }

    /**
     * Called when exiting this state
     * @param {Object} context - Context object
     */
    exit(context) {
        // Override in subclasses
    }

    /**
     * Called every frame while in this state
     * @param {Object} context - Context object containing entity, game state, etc.
     */
    update(context) {
        // Override in subclasses
    }
}

export { StateMachine, BaseState };