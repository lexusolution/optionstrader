class DecisionTreeService {
  constructor(pool) {
    this.pool = pool;
  }

  // Get complete decision tree structure
  async getDecisionTree(treeId = 1) {
    try {
      // Get questions
      const questionsQuery = `
        SELECT 
          dtq.id,
          dtq.question_id,
          dtq.question_text,
          dtq.display_order
        FROM decision_tree_questions dtq
        WHERE dtq.tree_id = $1
        ORDER BY dtq.display_order, dtq.question_id
      `;
      
      const questionsResult = await this.pool.query(questionsQuery, [treeId]);
      const questions = questionsResult.rows;

      // Get options for each question
      const questionsWithOptions = await Promise.all(
        questions.map(async (question) => {
          const optionsQuery = `
            SELECT 
              dto.id,
              dto.option_id,
              dto.option_text,
              dto.next_question_id,
              dto.result_key,
              dto.display_order
            FROM decision_tree_options dto
            WHERE dto.question_id = $1
            ORDER BY dto.display_order, dto.option_id
          `;
          
          const optionsResult = await this.pool.query(optionsQuery, [question.id]);
          return {
            id: question.question_id,
            question: question.question_text,
            options: optionsResult.rows.map(option => ({
              id: option.option_id,
              text: option.option_text,
              nextQuestion: option.next_question_id,
              result: option.result_key
            }))
          };
        })
      );

      // Get results
      const resultsQuery = `
        SELECT 
          result_key,
          title,
          description
        FROM decision_tree_results
        WHERE tree_id = $1
      `;
      
      const resultsResult = await this.pool.query(resultsQuery, [treeId]);
      const results = {};
      resultsResult.rows.forEach(row => {
        results[row.result_key] = {
          title: row.title,
          description: row.description
        };
      });

      return {
        questions: questionsWithOptions,
        results: results
      };
    } catch (error) {
      console.error('Error getting decision tree:', error);
      throw error;
    }
  }

  // Save complete decision tree structure
  async saveDecisionTree(treeId, decisionTreeData) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Clear existing data
      await client.query('DELETE FROM decision_tree_options WHERE question_id IN (SELECT id FROM decision_tree_questions WHERE tree_id = $1)', [treeId]);
      await client.query('DELETE FROM decision_tree_questions WHERE tree_id = $1', [treeId]);
      await client.query('DELETE FROM decision_tree_results WHERE tree_id = $1', [treeId]);

      // Insert questions
      for (const question of decisionTreeData.questions) {
        const questionInsertQuery = `
          INSERT INTO decision_tree_questions (tree_id, question_id, question_text, display_order)
          VALUES ($1, $2, $3, $4)
          RETURNING id
        `;
        
        const questionResult = await client.query(questionInsertQuery, [
          treeId,
          question.id,
          question.question,
          question.id // Use question id as display order
        ]);
        
        const dbQuestionId = questionResult.rows[0].id;

        // Insert options for this question
        for (const option of question.options) {
          const optionInsertQuery = `
            INSERT INTO decision_tree_options (
              question_id, option_id, option_text, next_question_id, result_key, display_order
            )
            VALUES ($1, $2, $3, $4, $5, $6)
          `;
          
          await client.query(optionInsertQuery, [
            dbQuestionId,
            option.id,
            option.text,
            option.nextQuestion || null,
            option.result || null,
            question.options.indexOf(option)
          ]);
        }
      }

      // Insert results
      for (const [resultKey, resultData] of Object.entries(decisionTreeData.results)) {
        const resultInsertQuery = `
          INSERT INTO decision_tree_results (tree_id, result_key, title, description)
          VALUES ($1, $2, $3, $4)
        `;
        
        await client.query(resultInsertQuery, [
          treeId,
          resultKey,
          resultData.title,
          resultData.description
        ]);
      }

      await client.query('COMMIT');
      return { success: true, message: 'Decision tree saved successfully' };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error saving decision tree:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Add a new question
  async addQuestion(treeId, questionData) {
    try {
      console.log('DecisionTreeService: Adding question:', { treeId, questionData });
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        console.log('Transaction started');

        // First check if the decision tree exists
        const checkTreeQuery = `
          SELECT id FROM decision_trees WHERE id = $1
        `;
        const treeResult = await client.query(checkTreeQuery, [treeId]);
        
        if (treeResult.rows.length === 0) {
          console.log('Creating default decision tree');
          // Create the default tree if it doesn't exist
          await client.query(`
            INSERT INTO decision_trees (id, name, description)
            VALUES ($1, 'Stock Options Decision Tree', 'Default decision tree for stock options trading recommendations')
          `, [treeId]);
        }

        // Get the next available question_id
        const nextIdQuery = `
          SELECT COALESCE(MAX(question_id), 0) + 1 as next_id 
          FROM decision_tree_questions 
          WHERE tree_id = $1
        `;
        const nextIdResult = await client.query(nextIdQuery, [treeId]);
        const nextQuestionId = nextIdResult.rows[0].next_id;

        const questionInsertQuery = `
          INSERT INTO decision_tree_questions (tree_id, question_id, question_text, display_order)
          VALUES ($1, $2, $3, $4)
          RETURNING id
        `;
        
        console.log('Executing insert query with params:', {
          treeId,
          questionId: nextQuestionId,
          questionText: questionData.question,
          displayOrder: nextQuestionId
        });

        const result = await client.query(questionInsertQuery, [
          treeId,
          nextQuestionId,
          questionData.question,
          nextQuestionId
        ]);

        console.log('Question inserted successfully:', result.rows[0]);

        await client.query('COMMIT');
        return { success: true, id: result.rows[0].id };
      } catch (error) {
        console.error('Error in transaction:', error);
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
        console.log('Client released');
      }
    } catch (error) {
      console.error('Error adding question:', error);
      console.error('Error stack:', error.stack);
      throw error;
    }
  }

  // Update question order
  async updateQuestionOrder(treeId, questionId, newDisplayOrder) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      console.log('Transaction started for updating question order:', {
        treeId,
        questionId,
        newDisplayOrder
      });

      // Get current display_order
      const currentOrderQuery = `
        SELECT display_order 
        FROM decision_tree_questions 
        WHERE tree_id = $1 AND question_id = $2
      `;
      const currentOrderResult = await client.query(currentOrderQuery, [treeId, questionId]);
      
      if (currentOrderResult.rows.length === 0) {
        throw new Error('Question not found');
      }

      const currentOrder = currentOrderResult.rows[0].display_order;

      // Update display_order for all affected questions
      if (newDisplayOrder > currentOrder) {
        // Moving down - shift questions in between up
        await client.query(`
          UPDATE decision_tree_questions
          SET display_order = display_order - 1,
              updated_at = CURRENT_TIMESTAMP
          WHERE tree_id = $1
            AND display_order > $2
            AND display_order <= $3
        `, [treeId, currentOrder, newDisplayOrder]);
      } else {
        // Moving up - shift questions in between down
        await client.query(`
          UPDATE decision_tree_questions
          SET display_order = display_order + 1,
              updated_at = CURRENT_TIMESTAMP
          WHERE tree_id = $1
            AND display_order >= $2
            AND display_order < $3
        `, [treeId, newDisplayOrder, currentOrder]);
      }

      // Update the question's display_order
      await client.query(`
        UPDATE decision_tree_questions
        SET display_order = $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE tree_id = $2 AND question_id = $3
      `, [newDisplayOrder, treeId, questionId]);

      await client.query('COMMIT');
      return { success: true };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error updating question order:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Update a question
  async updateQuestion(treeId, questionId, questionData) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      console.log('Transaction started for updating question:', {
        treeId,
        questionId,
        questionData
      });

      // First verify the question exists
      const checkQuery = `
        SELECT id FROM decision_tree_questions 
        WHERE tree_id = $1 AND question_id = $2
      `;
      const checkResult = await client.query(checkQuery, [treeId, questionId]);
      
      if (checkResult.rows.length === 0) {
        throw new Error(`Question not found with treeId=${treeId} and questionId=${questionId}`);
      }

      const updateQuery = `
        UPDATE decision_tree_questions 
        SET question_text = $1, updated_at = CURRENT_TIMESTAMP
        WHERE tree_id = $2 AND question_id = $3
        RETURNING id, question_id, question_text
      `;
      
      console.log('Executing update query with params:', {
        questionText: questionData.question,
        treeId,
        questionId
      });

      const result = await client.query(updateQuery, [
        questionData.question,
        treeId,
        questionId
      ]);

      console.log('Update result:', result.rows[0]);

      await client.query('COMMIT');
      return { 
        success: true, 
        rowsAffected: result.rowCount,
        updatedQuestion: result.rows[0]
      };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error updating question:', error);
      throw error;
    } finally {
      client.release();
      console.log('Client released');
    }
  }

  // Delete a question
  async deleteQuestion(treeId, questionId) {
    try {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');

        // Get the database question ID
        const questionQuery = `
          SELECT id FROM decision_tree_questions 
          WHERE tree_id = $1 AND question_id = $2
        `;
        const questionResult = await client.query(questionQuery, [treeId, questionId]);
        
        if (questionResult.rows.length === 0) {
          throw new Error('Question not found');
        }

        const dbQuestionId = questionResult.rows[0].id;

        // Delete options first (cascade should handle this, but being explicit)
        await client.query('DELETE FROM decision_tree_options WHERE question_id = $1', [dbQuestionId]);
        
        // Delete question
        await client.query('DELETE FROM decision_tree_questions WHERE id = $1', [dbQuestionId]);

        await client.query('COMMIT');
        return { success: true };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Error deleting question:', error);
      throw error;
    }
  }

  // Add an option to a question
  async addOption(treeId, questionId, optionData) {
    try {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');

        // Get the database question ID
        const questionQuery = `
          SELECT id FROM decision_tree_questions 
          WHERE tree_id = $1 AND question_id = $2
        `;
        const questionResult = await client.query(questionQuery, [treeId, questionId]);
        
        if (questionResult.rows.length === 0) {
          throw new Error('Question not found');
        }

        const dbQuestionId = questionResult.rows[0].id;

        const optionInsertQuery = `
          INSERT INTO decision_tree_options (
            question_id, option_id, option_text, next_question_id, result_key, display_order
          )
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING id
        `;
        
        const result = await client.query(optionInsertQuery, [
          dbQuestionId,
          optionData.id,
          optionData.text,
          optionData.nextQuestion || null,
          optionData.result || null,
          optionData.displayOrder || 0
        ]);

        await client.query('COMMIT');
        return { success: true, id: result.rows[0].id };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Error adding option:', error);
      throw error;
    }
  }

  // Update an option
  async updateOption(treeId, questionId, optionId, optionData) {
    try {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');

        // Get the database question ID
        const questionQuery = `
          SELECT id FROM decision_tree_questions 
          WHERE tree_id = $1 AND question_id = $2
        `;
        const questionResult = await client.query(questionQuery, [treeId, questionId]);
        
        if (questionResult.rows.length === 0) {
          throw new Error('Question not found');
        }

        const dbQuestionId = questionResult.rows[0].id;

        const updateQuery = `
          UPDATE decision_tree_options 
          SET option_text = $1, next_question_id = $2, result_key = $3, updated_at = CURRENT_TIMESTAMP
          WHERE question_id = $4 AND option_id = $5
        `;
        
        const result = await client.query(updateQuery, [
          optionData.text,
          optionData.nextQuestion || null,
          optionData.result || null,
          dbQuestionId,
          optionId
        ]);

        await client.query('COMMIT');
        return { success: true, rowsAffected: result.rowCount };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Error updating option:', error);
      throw error;
    }
  }

  // Delete an option
  async deleteOption(treeId, questionId, optionId) {
    try {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');

        // Get the database question ID
        const questionQuery = `
          SELECT id FROM decision_tree_questions 
          WHERE tree_id = $1 AND question_id = $2
        `;
        const questionResult = await client.query(questionQuery, [treeId, questionId]);
        
        if (questionResult.rows.length === 0) {
          throw new Error('Question not found');
        }

        const dbQuestionId = questionResult.rows[0].id;

        const deleteQuery = `
          DELETE FROM decision_tree_options 
          WHERE question_id = $1 AND option_id = $2
        `;
        
        const result = await client.query(deleteQuery, [dbQuestionId, optionId]);

        await client.query('COMMIT');
        return { success: true, rowsAffected: result.rowCount };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Error deleting option:', error);
      throw error;
    }
  }

  // Save decision tree session results
  async saveSessionResults(treeId, sessionId, answers, finalResult) {
    try {
      const insertQuery = `
        INSERT INTO decision_tree_sessions (tree_id, session_id, answers, final_result)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `;
      
      const result = await this.pool.query(insertQuery, [
        treeId,
        sessionId,
        JSON.stringify(answers),
        finalResult
      ]);

      return { success: true, id: result.rows[0].id };
    } catch (error) {
      console.error('Error saving session results:', error);
      throw error;
    }
  }

  // Get session results
  async getSessionResults(sessionId) {
    try {
      const query = `
        SELECT 
          dts.*,
          dt.name as tree_name
        FROM decision_tree_sessions dts
        JOIN decision_trees dt ON dts.tree_id = dt.id
        WHERE dts.session_id = $1
        ORDER BY dts.created_at DESC
      `;
      
      const result = await this.pool.query(query, [sessionId]);
      return result.rows;
    } catch (error) {
      console.error('Error getting session results:', error);
      throw error;
    }
  }

  // Get all session results for a tree
  async getAllSessionResults(treeId, limit = 100) {
    try {
      const query = `
        SELECT 
          dts.*,
          dt.name as tree_name
        FROM decision_tree_sessions dts
        JOIN decision_trees dt ON dts.tree_id = dt.id
        WHERE dts.tree_id = $1
        ORDER BY dts.created_at DESC
        LIMIT $2
      `;
      
      const result = await this.pool.query(query, [treeId, limit]);
      return result.rows;
    } catch (error) {
      console.error('Error getting all session results:', error);
      throw error;
    }
  }
}

module.exports = DecisionTreeService;

